#!/bin/bash
# Run from this directory. Usage: bash render.sh /path/to/mesh.json /path/to/out
set -euo pipefail
mesh=$(realpath "$1")
mkdir -p "$2"
out=$(realpath "$2")
node export.mjs "$mesh" "$out/mark.bin"
g++ -std=c++17 -O3 -ffast-math -fopenmp -march=native film.cpp -o "$out/render"
cd "$out"
export OMP_NUM_THREADS=3
if [ ! -s weather.rgb ]; then
  ./render weather 1280 1280 16 0 288 1 bg > weather.rgb
fi
test "$(stat -c %s weather.rgb)" = 796262400
ffmpeg -nostdin -threads 3 -hide_banner -loglevel error -y -f rawvideo -s 1280x720 -pixel_format rgb24 -framerate 16 -i weather.rgb -c:v libx264 -preset veryfast -crf 18 -g 16 -threads 3 -pix_fmt yuv420p -movflags +faststart weather.mp4
bash "$OLDPWD/motion.sh" "$out"
