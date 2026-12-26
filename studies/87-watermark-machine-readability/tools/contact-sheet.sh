#!/usr/bin/env bash
# Lays 100 % crops of the lossless PNGs side by side, one row per opacity, for a person to judge by eye.
# Usage: contact-sheet.sh <work-dir> <size> <out.png>
set -euo pipefail
work="$1"; size="$2"; out="$3"; tmp="$(mktemp -d)"
for o in 0.06 0.04 0.03 0.02 0.015 0.01 0.0075 0.005; do
  for t in light dark; do
    convert "$work/png/$t-s$size-o$o.png" -crop 640x260+260+560 +repage \
      -gravity NorthWest -background '#888' -splice 0x22 -fill white -pointsize 16 -annotate +6+3 "$t  opacity $o  size $size" "$tmp/$o-$t.png"
  done
  convert "$tmp/$o-light.png" "$tmp/$o-dark.png" +append "$tmp/row-$o.png"
done
convert $(ls "$tmp"/row-*.png | sort -t- -k2 -gr) -append "$out"
rm -rf "$tmp"
