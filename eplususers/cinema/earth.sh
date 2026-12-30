#!/usr/bin/env bash
# Usage: bash earth.sh /tmp/earth-work /tmp/earth.mp4
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
work=${1:?Working directory required}
output=${2:?Destination MP4 required}
mkdir -p "$work"
python -m pip download --no-deps --disable-pip-version-check --only-binary=:all: \
  --dest "$work" basemap-data==2.0.0 geonamescache==3.0.0
python - "$work" <<'PY'
import json, sys, zipfile
from pathlib import Path
work = Path(sys.argv[1])
with zipfile.ZipFile(work/'basemap_data-2.0.0-py3-none-any.whl') as archive:
    (work/'bmng.jpg').write_bytes(archive.read('mpl_toolkits/basemap_data/bmng.jpg'))
with zipfile.ZipFile(work/'geonamescache-3.0.0-py3-none-any.whl') as archive:
    cities = json.loads(archive.read('geonamescache/data/cities15000.json'))
    with (work/'cities.txt').open('w') as out:
        for city in cities.values():
            print(city['longitude'], city['latitude'], city['population'], file=out)
PY
ffmpeg -loglevel error -y -i "$work/bmng.jpg" -pix_fmt rgb24 -f rawvideo "$work/earth.rgb"
g++ -std=c++17 -Ofast -march=native -fopenmp "$here/earth.cpp" -o "$work/earth"
export OMP_NUM_THREADS=${OMP_NUM_THREADS:-3}
"$work/earth" "$work/earth.rgb" "$work/cities.txt" | ffmpeg -loglevel error \
  -f rawvideo -s 1920x1080 -pix_fmt rgb24 -framerate 24 -i - -an \
  -vf scale=out_color_matrix=bt709 -colorspace bt709 -color_primaries bt709 -color_trc bt709 \
  -c:v libx264 -preset fast -threads 2 -crf 14 -pix_fmt yuv420p -movflags +faststart -y "$output"
