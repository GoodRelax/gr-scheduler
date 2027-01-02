#!/usr/bin/env bash
# Runs the whole study: variants -> web-meeting degradations -> machine reading -> results.jsonl.
# Usage: run-all.sh <work-dir> [label]
#   label defaults to "user 2026-12-06T09:10:35Z"; it must be "user " plus an RFC 3339 UTC time.
# Needs: dist/index.html built, tesseract (eng), ffmpeg with libx264, ImageMagick, python3 with cv2 and numpy.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
work="${1:-/tmp/grs-watermark-study}"
label="${2:-user 2026-12-06T09:10:35Z}"
stamp="${label#user }"
GRS_WATERMARK_LABEL="$label" node "$here/make-variants.mjs" "$work" > /dev/null
ls "$work"/png/*.png | xargs -P 4 -I{} "$here/degrade.sh" {} "$work/degraded"
ls "$work"/degraded/*.png | STAMP="$stamp" HERE="$here" xargs -P 4 -I{} sh -c '
  f="{}"; b=$(basename "$f"); theme=${b%%-*}; size=$(echo "$b" | sed -E "s/.*-s([0-9.]+)-o.*/\1/")
  python3 -I "$HERE/decode.py" "$f" --theme "$theme" --size "$size" --stamp "$STAMP"' > "$work/results.jsonl"
wc -l < "$work/results.jsonl"
