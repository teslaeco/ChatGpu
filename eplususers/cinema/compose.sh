#!/bin/bash
set -euo pipefail
# Usage: bash compose.sh path/to/mesh.json path/to/Plususers-8K.mp4 output_directory
mkdir -p "$3"
out=$(realpath "$3")
export UV_THREADPOOL_SIZE=2
node "$(dirname "$0")"/layer.cjs "$1" | ffmpeg -nostdin -threads 2 -v error -stats_period 2 -progress "$out/effects.log" -y -i "$2" -f rawvideo -pix_fmt rgba -s 1280x720 -framerate 12 -i pipe:0 -filter_complex_threads 3 -filter_complex '[1:v]scale=7680:4320:flags=bilinear,format=yuva420p[fx];[0:v][fx]overlay=shortest=1:format=yuv420,split=2[full][sm];[sm]scale=1280:720:flags=fast_bilinear[web]' -map '[full]' -pix_fmt yuv420p -c:v libx264 -threads 3 -crf 17 -g 24 -preset ultrafast -level:v 6.0 -movflags +faststart "$out/Plususers-Zywioly-8K.mp4" -map '[web]' -c:v libx264 -threads 2 -crf 17 -g 24 -preset veryfast -movflags +faststart "$out/Plususers-Zywioly-HD.mp4"
