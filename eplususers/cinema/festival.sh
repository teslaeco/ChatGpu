#!/bin/bash
set -euo pipefail
mkdir -p "$1"
F=$(realpath "$1")
cd "$(dirname "$0")"
render(){
  node festival.cjs "$F" 1920 "$1" "$2" 2>"$F/cocoa-$1.log" |
  ffmpeg -y -nostdin -v error -f rawvideo -pix_fmt rgba -s:v 1920x1080 -r 24 -i pipe:0 \
   -vf 'scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p' \
   -color_primaries bt709 -color_trc bt709 -colorspace bt709 -threads 2 -c:v libx264 \
   -preset veryfast -crf 15 -g 48 -an "$F/cocoa-$1.mp4"
}
render 0 180 & a=$!
render 180 360 & b=$!
render 360 540 & c=$!
wait "$a"; wait "$b"; wait "$c"
