#!/bin/bash
# Join the first cut without transcoding it for the master. Provide the final
# 42 s mix as combined.wav. Encode a bounded bitrate edition for Pages.
set -euo pipefail
F=$(realpath "$1")
cd "$(dirname "$0")"
clip(){ ffmpeg -y -nostdin -v error "$@"; }
if [[ ${2:-} != --mux ]]; then
 clip -i ../public/Plususers-Trailer.mp4 -map 0:v -c:v copy "$F/lead.mp4"
 clip -i "$F/earth.mp4" -an -vf 'ass=planet.ass,fade=in:d=0.35,fade=out:st=5.17:d=0.33' \
  -c:v libx264 -threads 2 -crf 14 -g 48 -preset veryfast -pix_fmt yuv420p -colorspace bt709 -color_primaries bt709 -color_trc bt709 "$F/end.mp4"
 printf "file '%s.mp4'\n" lead cocoa-0 cocoa-180 cocoa-360 valleys end > "$F/join"
 clip -f concat -safe 0 -i "$F/join" -an -c:v copy "$F/visual.mp4"
 test "$(ffprobe -v error -select_streams v:0 -show_entries stream=nb_frames -of csv=p=0 "$F/visual.mp4")" = 1584
 clip -i "$F/visual.mp4" -an -c:v libx264 -threads 3 -g 48 -crf 17 -maxrate 11000k -bufsize 15M \
  -pix_fmt yuv420p -preset veryfast -colorspace bt709 -color_primaries bt709 -color_trc bt709 "$F/web.mp4"
 clip -i "$F/visual.mp4" -vf 'select=eq(n\,63)+eq(n\,382)+eq(n\,796)+eq(n\,908)+eq(n\,1386)+eq(n\,1539),scale=320:180:flags=lanczos,tile=6x1' \
  -frames:v 1 -c:v libwebp -quality 91 "$F/planet-scenes.webp"
 clip -ss 40.48 -i "$F/visual.mp4" -frames:v 1 -c:v libwebp -quality 95 "$F/planet-poster.webp"
fi
if [[ ${2:-} = --visual ]];then exit 0; fi
clip -i ../public/Plususers-Trailer.mp4 -i "$F/combined.wav" \
 -filter_complex '[0:a]atrim=end_sample=1152000,afade=t=out:st=23.72:d=0.28[a];[a][1:a]concat=n=2:v=0:a=1[m]' \
 -map '[m]' -c:a aac -ar 48000 -b:a 256k "$F/show.m4a"
for version in visual web;do
 clip -i "$F/$version.mp4" -i "$F/show.m4a" -i ../public/planeta-pl.vtt \
   -map 0:v -map 1:a -map 2:s -c:v copy -c:a copy -c:s mov_text -disposition:s:0 0 \
   -metadata:s:a:0 language=pol -metadata:s:s:0 language=pol -movflags +faststart \
   -metadata title="+USERS · Od iskry do rzek" \
   -metadata comment="Concept film. NASA BMNG. GeoNames CC BY 4.0. SFX: Digifish music, Luftrum, Porrumentzio, felix.blume, gluckose, ezwa, InspectorJ, Q.K., ikayuka, kvgarlic, SoundBiterSFX, Joseph Sardin. Credits: https://github.com/teslaeco/ChatGpu/blob/main/eplususers/cinema/TRAILER-CREDITS.md" \
   "$F/Planeta-$version.mp4"
done
test "$(stat -c %s "$F/Planeta-web.mp4")" -lt 104857600
