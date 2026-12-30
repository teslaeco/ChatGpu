# +USERS · alfabet 3D

Zestaw powstał na podstawie wyglądu logo +USERS. Kontury sześciu elementów logo odtworzono z rysunku autora, z zachowaniem odrębnych kształtów obu S. Wzory tych brył odtworzono wektorowo według rysunku autora. Pozostałe znaki wykorzystują kontury DejaVu Sans Bold i proceduralne wzory. Modele można otworzyć w Blenderze przez import glTF 2.0. W trybie podglądu materiałów widać kolor oraz światło linii LED.

| Plik | Zawartość |
| --- | --- |
| `plus-users.glb` | Sześć niezależnych obiektów, plus nad napisem USERS |
| `alphabet.glb` | Tablica wszystkich 129 modeli, każdy we własnym węźle |
| `glyphs.zip` | Całe logo, 129 osobnych plików GLB, spis znaków w `index.json` oraz licencja fontu |

Zestaw obejmuje 94 widoczne znaki ASCII, 18 polskich liter, 16 dodatkowych symboli (€£§©®°±×÷…—„”→♥★) oraz drugi wariant S. Spacja oznacza odstęp. Nazwa każdego pliku w ZIP-ie odpowiada numerowi Unicode, np. `U+0104.glb` oznacza Ą. Pierwsze S ma mozaikę, a końcowe S (`S2`, plik `U+0053-2.glb`) ma niebiesko-zieloną siatkę.

Każdy znak ma osobną mapę koloru i emisji PNG wbudowaną w GLB. Użyto rozdzielczości 1024 × 1024 dla logo i 384 × 384 dla pozostałych znaków. Obrzeża są fazowane z obu stron. Litery z kropkami i część innych znaków mają kilka odrębnych, szczelnych brył. Przy druku trzeba dobrać skalę i sposób mocowania drobnych elementów. Testy obejmują cyfrową geometrię.

## Odtwarzanie

Do przygotowania materiałów logo potrzebne są Node.js i @napi-rs/canvas. Domyślnie projektor renderuje każdy znak wprost z `../public/plususers-detail.svg`. Plik SVG można odtworzyć poleceniem `python3 -B detail.py` z tego katalogu. Aby użyć oryginału, ustaw zmienną `PLUSUSERS_ART` na ścieżkę do rysunku PNG 1920 × 1080 przed uruchomieniem generatora. W katalogu tego pliku uruchom poniższe polecenia. Sprawdzone środowisko to Python 3.12 z fontem DejaVu Sans Bold 2.37 oraz Shapely z GEOS 3.13. Do samego oglądania plików GLB nie potrzeba Pythona ani fontu.

```sh
npm install --no-save --package-lock=false @napi-rs/canvas@0.1.100
python3.12 -m venv /tmp/plususers-venv
. /tmp/plususers-venv/bin/activate
python -m pip install -r requirements.txt
python build.py --font /usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf --out /tmp/plususers-3d --mesh /tmp/mesh.json
python -m unittest -v test_type3d
```

Opcja `--only-mesh --mesh /tmp/mesh.json` pomija materiały oraz zapis archiwum i GLB. Bez `--out` skrypt zastępuje trzy pliki wynikowe obok skryptu. Testy korzystają z plików obok skryptu. Sprawdzają szczelność, orientację ścian, dodatnią objętość każdej bryły, fazowanie, brak trójkątów o zerowym polu, tekstury, brak kolizji między znakami oraz zgodność tablicy, logo i archiwum.

W JSON-ie kluczem jest znak Unicode lub `S2`. Pole `v` zawiera kolejne trójki współrzędnych XYZ. Pole `f` zawiera trójki indeksów od zera. Oś X wskazuje w prawo, Y w górę, a Z do obserwatora. Wysokość H wynosi 1, środek H ma Y = 0, zaś głębokość modelu wynosi 0,18. Pole `advance` podaje sugerowany odstęp między środkami przy powtarzaniu tego samego znaku. Przy różnych znakach można użyć średniej ich odstępów.

Licencję konturów DejaVu zawiera [LICENSE-DejaVu.txt](LICENSE-DejaVu.txt). Dołącz tę informację przy przekazywaniu modeli.
