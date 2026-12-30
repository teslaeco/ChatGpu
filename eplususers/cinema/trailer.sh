#!/bin/bash
# bash trailer.sh scratch-dir [weather.rgb]
set -euo pipefail
mkdir -p "$1"
work="$(realpath "$1")"
input="${2:-}"
if [[ -n "$input" ]]; then input=$(realpath "$input"); fi
cd "$(dirname "$0")"
if [[ -n "$input" ]]; then
  test "$(wc -c < "$input")" -eq 796262400
  cp "$input" "$work/weather.rgb"
else
  ffmpeg -nostdin -v error -y -i ../public/weather.mp4 -pix_fmt rgb24 -f rawvideo "$work/weather.rgb"
fi
test "$(wc -c < "$work/weather.rgb")" -eq 796262400
g++ -O3 -ffast-math -std=c++17 -march=native -fopenmp trailer_sea.cpp -o "$work/sea"
OMP_NUM_THREADS=3 "$work/sea" "$work/sea.raw"
OPENBLAS_NUM_THREADS=1 python3 trailer_sound.py "$work/sfx.wav"
segment(){
  node trailer.cjs "$work" 1920 "$1" "$2" 2>"$work/part-$1.log" |
    ffmpeg -nostdin -v error -y -f rawvideo -pix_fmt rgba -s:v 1920x1080 -r 24 -i pipe:0 \
      -pix_fmt yuv420p -threads 2 -c:v libx264 -crf 17 -maxrate 13M -bufsize 26M \
      -preset veryfast -g 48 -an "$work/part-$1.mp4"
}
# Split at frame boundaries so the depth and noise fields remain continuous.
pids=()
for pair in '0 132' '132 264' '264 426' '426 576'; do
  read -r start end <<<"$pair"
  segment "$start" "$end" &
  pids+=("$!")
done
for pid in "${pids[@]}"; do wait "$pid"; done
printf "file 'part-%s.mp4'\n" 0 132 264 426 > "$work/cuts.txt"
ffmpeg -nostdin -y -v error -f concat -i "$work/cuts.txt" -i "$work/sfx.wav" \
  -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -ar 48000 -movflags +faststart \
  -metadata title="+USERS • Litery i żywioły" "$work/Plususers-Trailer.mp4"
ffprobe -v error -show_entries stream=codec_name,width,height,duration,nb_frames,channels \
  -of compact "$work/Plususers-Trailer.mp4"
