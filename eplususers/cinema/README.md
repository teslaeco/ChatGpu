# +USERS · animacja żywiołów

Film przedstawia sześć proceduralnych scen, słońce, burzę z rozgałęzionymi piorunami, wir huraganu, falę tsunami, pustynię i gwiaździste niebo. To wizualizacja artystyczna. Film ma stałą kolejność aktywnych liter. Na stronie ta sama animacja tła jest mapowana w WebGL na losowane znaki, w tym cyfry. Po zmianie aktywnego znaku jego poprzednik znów korzysta ze swojej mapy koloru i emisji.

## Odtworzenie filmu

Przygotuj plik mesh.json według [instrukcji](../type3d/README.md). W tym katalogu uruchom polecenie na maszynie z Node.js, G++ z OpenMP i FFmpeg z libx264.

```sh
bash render.sh /tmp/mesh.json /tmp/plususers-film
```

Wynikiem jest film `Plususers-8K.mp4` o wymiarach 7680 × 4320, 12 kl./s, 144 klatki bez dźwięku. Program rasteryzuje trójkąty i fazowane krawędzie w docelowej rozdzielczości. Tło pogodowe ma rozdzielczość 1280 × 720, a jego wersja internetowa `weather.mp4` trwa 18 sekund przy 16 kl./s. Kopię do przeglądarki umieść w `../public/weather.mp4`. Film 8K korzysta z co drugiej klatki tła i trwa 12 sekund. Program używa procesora. Do renderowania animacji interaktywnej służy WebGL 2.

W katalogu wyników jest również roboczy plik `weather.rgb` (796 262 400 bajtów). Aby po zmianach scenerii wyrenderować tła ponownie, wskaż nowy katalog wyników.
