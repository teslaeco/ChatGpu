#!/bin/bash
# Extract actual frames for the player and its six chapter thumbnails.
set -euo pipefail
movie="$(realpath "$1")"
mkdir -p "$2"
ffmpeg -nostdin -v error -y -ss 2.66 -i "$movie" -frames:v 1 -c:v libwebp -quality 96 -compression_level 5 "$2/poster.webp"
ffmpeg -nostdin -v error -y -i "$movie" -vf 'select=eq(n\,62)+eq(n\,90)+eq(n\,163)+eq(n\,269)+eq(n\,373)+eq(n\,544),scale=320:180:flags=lanczos,tile=6x1' \
  -frames:v 1 -c:v libwebp -quality 90 "$2/scenes.webp"
