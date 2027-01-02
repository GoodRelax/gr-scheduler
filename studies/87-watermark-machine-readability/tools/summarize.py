"""Turns one or more results.jsonl into the Markdown tables of the study's README.

One table per theme. Rows: text size x opacity. Columns: the five degradations p0..p4.
Each cell: the wrong digits (out of the 14 digits of the time) read by M3, one number per run, joined by "/".
Below the tables: in how many cells plain OCR (best of M1, M2) read the whole time exactly.

Usage: python -I summarize.py <work-dir> [<work-dir> ...]
"""

import json
import os
import sys
from collections import defaultdict

PROFILES = ["p0", "p1", "p2", "p3", "p4"]
SIZES = ["0.01125", "0.0135", "0.0162", "0.01944"]
OPACITIES = ["0.06", "0.04", "0.03", "0.02", "0.015", "0.01", "0.0075", "0.005", "0"]


def load(work):
    cells = defaultdict(dict)
    for line in open(os.path.join(work, "results.jsonl"), encoding="utf-8"):
        row = json.loads(line)
        theme, rest = row["png"][:-4].split("-s", 1)
        size, rest = rest.split("-o", 1)
        opacity, profile = rest.rsplit("-", 1)
        cells[(theme, size, opacity)][profile] = row
    return cells


def main(works):
    runs = [load(w) for w in works]
    for theme in ("light", "dark"):
        print(f"\n#### {theme}\n")
        print("| text size | opacity | " + " | ".join(PROFILES) + " |")
        print("|:---|:---|" + ":---|" * len(PROFILES))
        for size in SIZES:
            for opacity in OPACITIES:
                if (theme, size, opacity) not in runs[0]:
                    continue
                parts = []
                for p in PROFILES:
                    values = [str(run[(theme, size, opacity)][p]["m3_wrong_digits"]) for run in runs]
                    worst = max(int(v) for v in values)
                    text = "/".join(values)
                    parts.append(f"**{text}**" if worst <= 1 else text)
                print(f"| {float(size) * 1920:.1f}px ({size}) | {opacity} | " + " | ".join(parts) + " |")
    print()
    for index, run in enumerate(runs, 1):
        exact = defaultdict(int)
        total = defaultdict(int)
        for (theme, size, opacity), found in run.items():
            if opacity == "0":
                continue
            for p in PROFILES:
                total[p] += 1
                exact[p] += min(found[p]["m1_stamp"], found[p]["m2_stamp"]) == 0
        print(f"- run {index}: OCR read the whole time exactly in " + ", ".join(f"{p} {exact[p]}/{total[p]}" for p in PROFILES))


if __name__ == "__main__":
    main(sys.argv[1:])
