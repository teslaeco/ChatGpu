# +USERS · animacja żywiołów

Film przedstawia sześć proceduralnych scen, słońce, burzę z rozgałęzionymi piorunami, wir huraganu, falę tsunami, pustynię i gwiaździste niebo. To wizualizacja artystyczna. Film ma stałą kolejność aktywnych liter. Na stronie ta sama animacja tła jest mapowana w WebGL na losowane znaki, w tym cyfry. Po zmianie aktywnego znaku jego poprzednik znów korzysta ze swojej mapy koloru i emisji.

## Odtworzenie filmu

Przygotuj plik mesh.json według [instrukcji](../type3d/README.md). W tym katalogu uruchom polecenie na maszynie z Node.js, G++ z OpenMP i FFmpeg z libx264.

```sh
bash render.sh /tmp/mesh.json /tmp/plususers-film
```

Wynikiem jest film `Plususers-8K.mp4` o wymiarach 7680 × 4320, 12 kl./s, 144 klatki bez dźwięku. Program rasteryzuje trójkąty i fazowane krawędzie w docelowej rozdzielczości. Tło pogodowe ma rozdzielczość 1280 × 720, a jego wersja internetowa `weather.mp4` trwa 18 sekund przy 16 kl./s. Kopię do przeglądarki umieść w `../public/weather.mp4`. Film 8K korzysta z co drugiej klatki tła i trwa 12 sekund. Program używa procesora. Do renderowania animacji interaktywnej służy WebGL 2.

W katalogu wyników jest również roboczy plik `weather.rgb` (796 262 400 bajtów). Aby po zmianach scenerii wyrenderować tła ponownie, wskaż nowy katalog wyników.

## Dodatkowa warstwa animacji

Po uruchomieniu `render.sh` można nałożyć zderzenie chmur, wyładowanie, płomienie, wodę, parasol i krople. Skrypt wykorzystuje te same funkcje co strona. Rzutuje geometryczne obrysy liter na maskę, aby krople spływały po powierzchni znaków.

```sh
npm install --no-save --package-lock=false @napi-rs/canvas@0.1.100
bash compose.sh /tmp/mesh.json /tmp/plususers-film/Plususers-8K.mp4 /tmp/plususers-final
```

Efekty powstają na przezroczystej warstwie 1280 × 720. Program nakłada ją na film 8K i tworzy jednocześnie wersję 1280 × 720 do szybkiego odtwarzania. Obie wersje mają po 144 klatki. Animacja nie zawiera dźwięku.

## Zwiastun z polskim lektorem

[Litery i żywioły](../public/Plususers-Trailer.mp4) trwa 24 sekundy. Wideo Full HD zawiera 576 klatek przy 24 kl./s. Sterowanie odtwarzaniem w studiu jest niezależne od interaktywnej pętli. Film zawiera błyski i grzmoty. Ma [polskie napisy](../public/trailer-pl.vtt), głos syntetyczny Piper i efekty stereo z [ośmioma nagraniami terenowymi](TRAILER-CREDITS.md).

Poza narzędziami z poprzedniej sekcji potrzebne są Python 3 z NumPy i SciPy oraz plik `../type3d/alphabet.glb`. Z tego katalogu wykonaj poniższe polecenia.

```sh
bash trailer.sh /tmp/plususers-trailer
node trailer.cjs /tmp/plususers-trailer 960 --stills 2.4 4.8 8.3 11.2 15.6 22.4
```

Wynik trafi do `/tmp/plususers-trailer/Plususers-Trailer.mp4`. Aby go udostępnić w studiu, skopiuj plik do `../public`. Skrypt pobiera nagrania z wersji wskazanych w wykazie źródeł i weryfikuje ich sumy. Głos jest dołączony w pliku `voice-pl.wav`. Do ponownego montażu z gotowych plików weather.rgb, mist.raw, sea.raw i mix.wav w katalogu roboczym użyj opcji `--prepared`. Zapewnij około 2 GB przestrzeni roboczej. Cztery procesy obliczają osobne zakresy klatek.

Tło dalekiego planu `north-atlantic.png` wygenerowano w OpenAI ImageGen. Mgłę, wiatr w chmurach, zmienne odbicia fal i błyskawice oblicza renderer. Program w `mist.cpp` całkuje światło rozproszone i tłumienie w trójwymiarowym polu gęstości. Zmiana kierunku wiatru z głębokością pozwala mgle płynąć przed literami w inną stronę niż za nimi. Film stanowi wizję artystyczną. Modele liter korzystają z rekonstrukcji wektorowej wzorów +USERS. Ich geometrię, światło i widoczność program oblicza dla każdej klatki.

Plakat i pasek rozdziałów można odtworzyć poleceniem `bash trailer_posters.sh ../public/Plususers-Trailer.mp4 ../public`. Aby ponownie zmontować tło interaktywne, uruchom `node interactive_weather.cjs /tmp/plususers-trailer poprzednia-pogoda.mp4 wynik.mp4`. W katalogu roboczym potrzebny jest plik weather.rgb z tej samej poprzedniej wersji filmu pogodowego. Za materiał wejściowy służy `eplususers/public/weather.mp4` z wersji `65317ea`. Montaż zastępuje klatki od 16 do 92. Druga część, z huraganem, falą, pustynią i gwiazdami, pozostaje bez zmian.

## Od iskry do rzek · film 66 s

[Wersja do studia](../public/Plususers-Planeta.mp4) ma 1584 klatki Full HD przy 24 kl./s, dźwięk stereo i [polskie napisy](../public/planeta-pl.vtt). Po 24 sekundach zwiastuna litery zmieniają się w pralinki, a następnie trafiają na scenę festiwalową. Od 46,5 s oglądamy dziesięć rzek na pustyni, a od 60,5 s Ziemię z orbity. Przebieg rzek jest wizją artystyczną. [Źródła obrazu i dźwięku](TRAILER-CREDITS.md) oraz [dane o Ziemi](earth.md) opisują, jak powstały te sceny.

### Montaż pełnej wersji

W katalogu `eplususers/cinema` użyj Linuksa z Bash, Node.js, G++ z C++17 i OpenMP, Pythonem 3 dostępnym jako `python` i `python3`, pip, NumPy i SciPy. Potrzebne są też FFmpeg i ffprobe z obsługą libx264, libwebp, libass, AAC i ebur128 oraz font Liberation Sans. W repozytorium są już zwiastun, alfabet GLB, tła i plik `river-voice.wav` z lektorem i odgłosami natury. Pierwszy montaż pobiera dwa nagrania publiczności i dwa pakiety danych geograficznych.

```sh
set -e
F=$(mktemp -d /tmp/plususers-planeta.XXXXXX)
echo "$F"
npm install --no-save --package-lock=false @napi-rs/canvas@0.1.100
bash festival.sh "$F"
bash valleys.sh "$F"
bash earth.sh "$F/orbit" "$F/earth.mp4"
python3 festival_fx.py "$F" --fetch
python3 festival_music.py "$F/music.wav" --mix "$F/fx.wav" river-voice.wav "$F/combined.wav"
bash planet.sh "$F"
ffprobe -v error -show_entries stream=codec_name,width,height,nb_frames,duration,channels,sample_rate -of compact "$F/Planeta-web.mp4"
```

`festival.sh` oblicza trzy odcinki po 180 klatek. `valleys.sh` tworzy 14 sekund dolin, a `earth.sh` ostatnie 5,5 sekundy. `planet.sh` bierze początek z `../public/Plususers-Trailer.mp4`, dołącza 42 sekundy miksu i zapisuje `Planeta-visual.mp4` oraz mniejszy `Planeta-web.mp4`. Po zmianie samego dźwięku lub napisów wystarczy `bash planet.sh "$F" --mux`, jeśli zachowano `visual.mp4` i `web.mp4`.

Aby zaktualizować pliki odtwarzacza, po sprawdzeniu wyniku skopiuj wersję internetową, plakat i pasek rozdziałów. Polecenia zastępują poprzednie pliki w `../public`.

```sh
cp "$F/Planeta-web.mp4" ../public/Plususers-Planeta.mp4
cp "$F/planet-poster.webp" "$F/planet-scenes.webp" ../public/
```
