#!/bin/bash
set -euo pipefail
cd "$1"
export OMP_NUM_THREADS=3
# Two seconds for each of the six scenes. Every frame renders the geometry at the target size.
./render mark.bin 7680 1280 16 0 144 2 | ffmpeg -nostdin -threads 2 -loglevel error -y -f rawvideo -pixel_format rgb24 -s 7680x4320 -framerate 12 -i pipe:0 -c:v libx264 -preset ultrafast -crf 18 -g 24 -pix_fmt yuv420p -threads 3 -level:v 6.0 -movflags +faststart Plususers-8K.mp4
