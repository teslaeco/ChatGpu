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
