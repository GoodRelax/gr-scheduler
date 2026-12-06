#!/usr/bin/env bash
# Degrades one PNG the way a web meeting and a re-shared capture would, writing one PNG per profile.
# Usage: degrade.sh <in.png> <out-dir>
# Profiles (all end back at 1920x1080, as the viewer's window shows it):
#   p0  lossless (the exported PNG itself)
#   p1  meeting, good line : 1280x720, H.264 CRF 28, 15 fps static clip, last frame, upscaled
#   p2  meeting, poor line : 960x540,  H.264 CRF 34, 15 fps static clip, last frame, upscaled
#   p3  re-shared capture  : 1280x720, JPEG quality 60, upscaled
#   p4  harsh              : 640x360,  JPEG quality 40, upscaled
set -euo pipefail
in="$1"; out="$2"; base="$(basename "$in" .png)"; tmp="$(mktemp -d)"
mkdir -p "$out"
cp "$in" "$out/$base-p0.png"
video() { # size crf tag
  ffmpeg -v error -y -loop 1 -framerate 15 -t 2 -i "$in" -vf "scale=$1:flags=area,format=yuv420p" \
    -c:v libx264 -preset medium -crf "$2" "$tmp/v.mp4"
  ffmpeg -v error -y -sseof -0.07 -i "$tmp/v.mp4" -frames:v 1 -vf "scale=1920:1080:flags=bicubic" "$out/$base-$3.png"
}
jpeg() { # size quality tag
  convert "$in" -filter Triangle -resize "$1!" -quality "$2" "$tmp/j.jpg"
  convert "$tmp/j.jpg" -filter Catrom -resize '1920x1080!' "$out/$base-$3.png"
}
video 1280:720 28 p1
video 960:540 34 p2
jpeg 1280x720 60 p3
jpeg 640x360 40 p4
rm -rf "$tmp"
