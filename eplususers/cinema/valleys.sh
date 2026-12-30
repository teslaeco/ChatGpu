#!/bin/bash
set -euo pipefail
F="$(realpath "$1")"
cd "$(dirname "$0")"
ffmpeg -v error -y -i dune.png -vf scale=1920:1080 -pix_fmt rgb24 -f rawvideo "$F/dunes.rgb"
g++ -O3 -std=c++17 -ffast-math -march=native valleys.cpp -o "$F/valleys"
cat >"$F/valleys.ass" <<'ASS'
[Script Info]
ScriptType: v4.00+
PlayResX: 1920
PlayResY: 1080
[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: plan,Liberation Sans,61,&H00EBF6FF,&H00FFFFFF,&H40221409,&H80331B07,-1,0,0,0,100,100,0,0,1,1,2,8,10,10,70,1
Style: info,Liberation Sans,25,&H00C1FAFE,&H00FFFFFF,&H30221409,&H800F0F0F,-1,0,0,0,100,100,5,0,1,1,1,8,10,10,31,1
Style: point,Liberation Sans,32,&H00FAFFFF,&H00FFFFFF,&H00281C08,&H00281C08,-1,0,0,0,100,100,0,0,3,7,0,5,5,5,5,1
[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
Dialogue: 0,0:00:00.65,0:00:13.80,info,,0,0,0,,{\fad(600,430)}TERRAFORMING PLANET   /   WIZJA
Dialogue: 0,0:00:00.75,0:00:05.18,plan,,0,0,0,,{\fad(600,390)}10 rzek na pustyniach
Dialogue: 0,0:00:05.18,0:00:08.75,plan,,0,0,0,,{\fad(380,430)}Woda w dolinach i zbiornikach
Dialogue: 0,0:00:08.75,0:00:13.80,plan,,0,0,0,,{\fad(480,470)}Zieleń wzdłuż brzegów
ASS
for i in {0..9}; do
  printf 'Dialogue: 0,0:00:0%d.%02d,0:00:08.40,point,,0,0,0,,{\\pos(%d,218)\\fad(250,430)}%02d\n' $((2+i*18/100)) $((i*18%100)) $((96+i*192)) $((i+1)) >>"$F/valleys.ass"
done
"$F/valleys" "$F/dunes.rgb" | ffmpeg -v error -y -f rawvideo -pix_fmt rgb24 -s:v 1920x1080 -r 24 -i - \
 -vf "ass=$F/valleys.ass,scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p" \
 -color_primaries bt709 -color_trc bt709 -colorspace bt709 -threads 2 -c:v libx264 -preset veryfast -crf 15 -g 48 -an "$F/valleys.mp4"
