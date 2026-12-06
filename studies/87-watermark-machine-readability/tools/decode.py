"""Tries to read the watermark label back out of one PNG, by three machine methods.

M1  enhance + OCR    : subtract the local background, keep only faint marks, stretch, turn upright, OCR.
                       Knows only the angle (S-220) and which way the ink goes (darker on light, lighter on dark).
M2  fold + OCR       : as M1, then take the median of every repeat of the label onto one cell (the label repeats
                       on a square lattice of S-222 x text size, turned by S-220), and OCR the folded cell.
                       Knows the angle and the text size; both are public in the spec.
M3  fold + template  : as M2, then read the 14 digits of the time by matching drawn trial labels (template_read).
                       Also knows the label's form, the name and the typeface.

Prints one JSON line: for M1 and M2 the edit distance of the best match of the time and the name in the OCR
text; for M3 the time it read and how many of its 14 digits are wrong.

Usage: python -I decode.py <png> --theme light|dark --size <S-221 coefficient> [--stamp <time>] [--save-dir DIR]
"""

import argparse
import json
import math
import os
import re
import subprocess
import sys
import tempfile
import warnings

import cv2
import numpy as np

STAMP = "2026-12-06T09:10:35Z"
NAME = "user"
ANGLE = -30.0  # S-220
STEP = 14.44  # S-222
WIDTH = 1920  # S-81
AREA = (188, 73, 1714, 989)  # the Task Group Lanes clip of the rendered sample, x y w h
OCR_SECONDS = 30
TIMEOUTS: list = []


def edit_distance(a: str, b: str) -> int:
    row = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        prev, row[0] = row[0], i
        for j, cb in enumerate(b, 1):
            prev, row[j] = row[j], min(row[j] + 1, row[j - 1] + 1, prev + (ca != cb))
    return row[-1]


def best_match(text: str, target: str) -> int:
    flat = re.sub(r"\s+", "", text)
    if len(flat) < len(target):
        return edit_distance(flat, target) if flat else len(target)
    best = len(target)
    for start in range(0, len(flat) - len(target) + 1):
        for width in (len(target) - 1, len(target), len(target) + 1):
            best = min(best, edit_distance(flat[start : start + width], target))
            if best == 0:
                return 0
    return best


def ocr(image: np.ndarray, psm: int) -> str:
    with tempfile.TemporaryDirectory() as tmp:
        path = os.path.join(tmp, "in.png")
        cv2.imwrite(path, image)
        try:
            result = subprocess.run(
                # The reader knows the label's alphabet: a name and an RFC 3339 UTC time (IMPS-870).
                ["tesseract", path, "stdout", "--psm", str(psm), "-l", "eng",
                 "-c", "tessedit_char_whitelist=abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-:. "],
                capture_output=True, text=True, check=False, timeout=OCR_SECONDS,
                # Why: tesseract's own threads fight the 4 parallel readers and push clean pages past the timeout.
                env={**os.environ, "OMP_THREAD_LIMIT": "1"},
            )
        except subprocess.TimeoutExpired:
            # Why: on a page of pure noise tesseract can run for many minutes; that page holds no label.
            TIMEOUTS.append(psm)
            return ""
        return result.stdout


def faint_layer(gray: np.ndarray, theme: str, text_px: float):
    """Returns (signal, weight): the faint marks on a flat background, and 0 where real content sits."""
    kernel = min(int(round(text_px * 2.0)) | 1, 255)
    background = cv2.medianBlur(gray.astype(np.uint8), kernel).astype(np.float32)
    diff = (background - gray) if theme == "light" else (gray - background)
    # Real content (bars, labels, grid) moves far more than any watermark under trial; drop it.
    content = np.abs(diff) > 14.0
    content = cv2.dilate(content.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
    weight = (~content).astype(np.float32)
    x, y, w, h = AREA
    mask = np.zeros_like(weight)
    mask[y : y + h, x : x + w] = 1.0
    weight *= mask
    signal = np.clip(diff, 0, None) * weight
    return signal, weight


def to_page(signal: np.ndarray, scale: float = 2.0) -> np.ndarray:
    """Dark text on white, stretched, enlarged for OCR."""
    smooth = cv2.GaussianBlur(signal, (0, 0), 0.8)
    top = np.percentile(smooth[smooth > 0], 99.5) if np.any(smooth > 0) else 1.0
    page = 255.0 - np.clip(smooth / max(top, 1e-6), 0, 1) * 255.0
    page = cv2.resize(page, None, fx=scale, fy=scale, interpolation=cv2.INTER_CUBIC)
    # Trap: cubic overshoots below 0 inside dark strokes; without the clip uint8 wraps them to white.
    return np.clip(page, 0, 255).astype(np.uint8)


def upright(image: np.ndarray) -> np.ndarray:
    h, w = image.shape[:2]
    turn = cv2.getRotationMatrix2D((w / 2, h / 2), ANGLE, 1.0)  # cv2 turns counter-clockwise for +
    cos, sin = abs(turn[0, 0]), abs(turn[0, 1])
    nw, nh = int(h * sin + w * cos), int(h * cos + w * sin)
    turn[0, 2] += nw / 2 - w / 2
    turn[1, 2] += nh / 2 - h / 2
    return cv2.warpAffine(image, turn, (nw, nh), flags=cv2.INTER_LINEAR, borderValue=0)


def fold(signal: np.ndarray, weight: np.ndarray, step: float) -> np.ndarray:
    """Takes, at each point of one lattice cell, the median over every repeat, then lays the cell 2 x 2.

    The label is the same in every repeat; the schedule under it is not, so the median keeps the label
    and drops the schedule. The 2 x 2 lay-out makes sure one label is whole somewhere.
    """
    s_up, w_up = upright(signal), upright(weight)
    cell = int(math.ceil(step))
    layers = []
    h, w = s_up.shape
    for j in range(int(h / step) + 1):
        for i in range(int(w / step) + 1):
            shift = np.float32([[1, 0, -i * step], [0, 1, -j * step]])
            part = cv2.warpAffine(s_up, shift, (cell, cell), flags=cv2.INTER_LINEAR)
            seen = cv2.warpAffine(w_up, shift, (cell, cell), flags=cv2.INTER_LINEAR)
            if seen.mean() < 0.2:
                continue
            layers.append(np.where(seen > 0.99, part, np.nan))
    # Why: a point no repeat covers is all-NaN; nanmedian warns on it, and nan_to_num below makes it 0.
    with warnings.catch_warnings():
        warnings.simplefilter("ignore", RuntimeWarning)
        middle = np.nanmedian(np.stack(layers), axis=0)
    return np.tile(np.nan_to_num(middle, nan=0.0), (2, 2))


def text_bands(cell: np.ndarray, text_px: float, count: int = 3) -> list:
    """The rows of the folded cell that look most like a line of text, each cut out as one band.

    A line of text is dense in left-right strokes; the smeared leftovers of the schedule are long and smooth.
    """
    flat = cell - cv2.GaussianBlur(cell, (0, 0), text_px)
    flat = np.clip(flat, 0, None)
    strokes = np.abs(np.diff(flat, axis=1)).sum(axis=1)
    score = np.convolve(strokes, np.ones(int(text_px)) / text_px, mode="same")
    half = int(text_px * 0.9)
    bands, taken = [], np.zeros_like(score, bool)
    for row in np.argsort(-score):
        if len(bands) == count:
            break
        if taken[max(row - 2 * half, 0) : row + 2 * half].any() or row < half or row + half > len(score):
            continue
        taken[row] = True
        bands.append(flat[row - half : row + half, :])
    return bands


def label_ink(text: str, font_path: str, text_px: float, blur: float) -> np.ndarray:
    """The label as ink (1 = ink, 0 = none), drawn in the given typeface, cut tight at the left.

    Drawn 4 times larger and shrunk, so a fractional text size (21.6 px) keeps its true width.
    """
    from PIL import Image, ImageDraw, ImageFont

    big = 4
    font = ImageFont.truetype(font_path, size=max(int(round(text_px * big)), 1))
    width = int(font.getlength(text)) + 8 * big
    height = int(text_px * 1.6 * big)
    canvas = Image.new("L", (width, height), 0)
    ImageDraw.Draw(canvas).text((2 * big, int(text_px * 0.15 * big)), text, fill=255, font=font)
    ink = np.asarray(canvas, np.float32) / 255.0
    ink = cv2.resize(ink, (max(width // big, 1), max(height // big, 1)), interpolation=cv2.INTER_AREA)
    return cv2.GaussianBlur(ink, (0, 0), blur) if blur > 0 else ink


def match(cell: np.ndarray, template: np.ndarray, near=None, slack: int = 4):
    """Best normalized correlation of the template in the cell; near=(x, y) limits the search to +-slack px."""
    x0 = y0 = 0
    if near is not None:
        x0, y0 = max(near[0] - slack, 0), max(near[1] - slack, 0)
        cell = cell[y0 : near[1] + template.shape[0] + slack, x0 : near[0] + template.shape[1] + slack]
    if template.shape[0] > cell.shape[0] or template.shape[1] > cell.shape[1]:
        return -1.0, (0, 0)
    found = np.nan_to_num(cv2.matchTemplate(cell, template, cv2.TM_CCOEFF_NORMED), nan=-1.0, posinf=-1.0, neginf=-1.0)
    _, best, _, where = cv2.minMaxLoc(found)
    return float(best), (where[0] + x0, where[1] + y0)


def template_read(folded: np.ndarray, text_px: float, font_path: str):
    """M3: reads the 14 digits of the time by trying each digit and keeping the one that matches best.

    Knows the label's form (name, then YYYY-MM-DDThh:mm:ssZ), the name, the typeface and the size.
    Finds where the label sits with the whole label, then decides digits left to right; each trial is the
    label up to the digit being decided, matched only within a few pixels of where the label sits.
    Two passes: the second finds the label again with the digits the first pass read.
    Returns (digits read as a time string, match score of the whole label read).
    """
    flat = np.clip(folded - cv2.GaussianBlur(folded, (0, 0), text_px), 0, None).astype(np.float32)
    # Why: a patch with no variance makes the normalized correlation undefined, which OpenCV reports as 1.
    flat += np.random.default_rng(0).normal(0, 1e-3, flat.shape).astype(np.float32)
    guess = list(f"{NAME} 8888-88-88T88:88:88Z")
    slots = [i for i, c in enumerate(guess) if c == "8"]
    blur, score, where = 1.0, -1.0, (0, 0)
    for trial_blur in (0.8, 1.6, 3.0):
        trial_score, trial_where = match(flat, label_ink("".join(guess), font_path, text_px, trial_blur))
        if trial_score > score:
            blur, score, where = trial_blur, trial_score, trial_where
    for _ in range(2):
        for slot in slots:
            scores = []
            for digit in "0123456789":
                trial = guess.copy()
                trial[slot] = digit
                # The prefix plus one more glyph, so a digit is judged also by where the next glyph lands.
                upto = "".join(trial[: slot + 2])
                scores.append(match(flat, label_ink(upto, font_path, text_px, blur), near=where)[0])
            guess[slot] = "0123456789"[int(np.argmax(scores))]
        score, where = match(flat, label_ink("".join(guess), font_path, text_px, blur))
    read = "".join(guess)
    return read[len(NAME) + 1 :], score


def main() -> None:
    global STAMP
    parser = argparse.ArgumentParser()
    parser.add_argument("png")
    parser.add_argument("--theme", choices=["light", "dark"], required=True)
    parser.add_argument("--size", type=float, required=True)
    parser.add_argument("--save-dir")
    parser.add_argument("--stamp", default="2026-12-06T09:10:35Z", help="the time the label really carries (the answer key)")
    parser.add_argument("--font", default="/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
                        help="the typeface the browser drew the label in (Chromium on this machine: Liberation Sans)")
    args = parser.parse_args()
    STAMP = args.stamp

    image = cv2.imread(args.png, cv2.IMREAD_COLOR)
    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY).astype(np.float32)
    text_px = args.size * WIDTH
    signal, weight = faint_layer(gray, args.theme, text_px)

    # Turned on the ink (0 = no mark) so the corners the turn adds come out white.
    m1_page = 255 - upright((255 - to_page(signal, 1.0)).astype(np.uint8))
    m1_page = np.clip(cv2.resize(m1_page.astype(np.float32), None, fx=1.5, fy=1.5, interpolation=cv2.INTER_CUBIC), 0, 255).astype(np.uint8)
    m1_text = ocr(m1_page, 11)

    folded = fold(signal, weight, STEP * text_px)
    m2_page = to_page(folded, 2.0)
    m2_text = ocr(m2_page, 11) + "\n" + ocr(m2_page, 6)
    for band in text_bands(folded, text_px):
        band_page = to_page(band, 3.0)
        m2_text += "\n" + ocr(band_page, 7)
        _, inked = cv2.threshold(cv2.GaussianBlur(band_page, (0, 0), 1.5), 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
        m2_text += "\n" + ocr(inked, 7)

    m3_read, m3_score = template_read(folded, text_px, args.font)

    if args.save_dir:
        os.makedirs(args.save_dir, exist_ok=True)
        stem = os.path.splitext(os.path.basename(args.png))[0]
        cv2.imwrite(os.path.join(args.save_dir, stem + "-m1.png"), m1_page)
        cv2.imwrite(os.path.join(args.save_dir, stem + "-m2.png"), m2_page)

    print(json.dumps({
        "png": os.path.basename(args.png),
        "m1_stamp": best_match(m1_text, STAMP),
        "m1_name": best_match(m1_text, NAME),
        "m2_stamp": best_match(m2_text, STAMP),
        "m2_name": best_match(m2_text, NAME),
        "m3_read": m3_read,
        "m3_wrong_digits": sum(a != b for a, b in zip(m3_read, STAMP)),
        "m3_score": round(m3_score, 3),
        "ocr_timeouts": len(TIMEOUTS),
    }))


if __name__ == "__main__":
    sys.exit(main())
