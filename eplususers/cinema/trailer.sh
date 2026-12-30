#!/bin/bash
# bash trailer.sh scratch-dir [--prepared]
set -euo pipefail
mkdir -p "$1"
work="$(realpath "$1")"
cd "$(dirname "$0")"
if [[ "${2:-}" != --prepared ]]; then
  ffmpeg -nostdin -v error -y -i ../public/weather.mp4 -pix_fmt rgb24 -f rawvideo "$work/weather.rgb"
  for input in sea mist; do
    src=trailer_sea.cpp
    if [[ "$input" = mist ]]; then src=mist.cpp; fi
    g++ -O3 -ffast-math -std=c++17 -march=native -fopenmp "$src" -o "$work/$input"
    OMP_NUM_THREADS=3 "$work/$input" "$work/$input.raw"
  done
  cp voice-pl.wav "$work/voice.wav"
  OPENBLAS_NUM_THREADS=1 python3 trailer_sound.py "$work/sfx.wav"
  OPENBLAS_NUM_THREADS=1 python3 trailer_mix.py "$work" --fetch
fi
test "$(wc -c < "$work/weather.rgb")" -eq 796262400
test "$(wc -c < "$work/mist.raw")" -eq 210124800
test "$(wc -c < "$work/sea.raw")" -eq 53821440
segment(){
  node trailer.cjs "$work" 1920 "$1" "$2" 2>"$work/part-$1.log" |
    ffmpeg -nostdin -v error -y -f rawvideo -pix_fmt rgba -s:v 1920x1080 -r 24 -i pipe:0 \
      -vf 'scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p' \
      -color_primaries bt709 -color_trc bt709 -colorspace bt709 -threads 2 -c:v libx264 \
      -crf 15 -maxrate 20M -bufsize 40M -preset veryfast -g 48 -an "$work/part-$1.mp4"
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
ffmpeg -nostdin -y -v error -f concat -i "$work/cuts.txt" -i "$work/mix.wav" -i ../public/trailer-pl.vtt \
  -map 0:v -map 1:a -map 2:s -c:v copy -c:a aac -b:a 256k -ar 48000 -c:s mov_text \
  -metadata:s:a:0 language=pol -metadata:s:s:0 language=pol -disposition:s:0 0 \
  -metadata title="+USERS • Litery i żywioły" -movflags +faststart \
  -metadata comment="SFX: Digifish music, Luftrum, Porrumentzio, felix.blume, gluckose, ezwa, InspectorJ, Q.K., ikayuka. Credits: https://github.com/teslaeco/ChatGpu/blob/main/eplususers/cinema/TRAILER-CREDITS.md" \
  "$work/Plususers-Trailer.mp4"
ffprobe -v error -show_entries stream=codec_name,width,height,duration,nb_frames,channels \
  -of compact "$work/Plususers-Trailer.mp4"
