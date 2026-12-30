# Pracownia liter 3D +USERS

Otwórz [pracownię](https://teslaeco.github.io/ChatGpu/blog/letters/) albo [galerię](https://teslaeco.github.io/ChatGpu/blog/letters/#modele). Projekt powstaje w pamięci przeglądarki. Wczytane zdjęcia pozostają na urządzeniu. Wyeksportowany model zawiera wybrane tekstury i treść widoczną w projekcie. Przed udostępnieniem sprawdź, czy masz prawa do materiałów oraz czy zaproszenie może trafić do odbiorców.

- **Okładka** ma proporcje 1∶1, **Zaproszenie** 4∶5. Oba projekty mają osobne pola tekstowe. W pierwszym przejściu pomiędzy nimi edytor przenosi zmienione ustawienia. Plik własnego tła lub materiału jest wspólny dla obu projektów.
- **Napis 3D** mieści trzy wiersze. Nadtytuł i maksymalnie cztery wiersze opisu można również zamienić w bryły przez **Cały tekst w 3D**. Dostępnych jest 129 wzorów w każdym z trzech krojów. W DejaVu Serif Bold symbol ★ korzysta z konturu DejaVu Sans Bold. Dwa różne S z projektu autora są dostępne w Sans +USERS.
- **PNG** zachowuje widok z cieniami. **Projekt 3D** zapisuje prostokątną płytkę z grafiką i osobne modele liter. **Napis** pomija płytkę. GLB ma materiały PBR, więc oświetlenie w docelowej scenie wpłynie na wygląd. Akcenty, kropki i inne niepołączone fragmenty wymagają sprawdzenia przed drukiem. Te pliki są przeznaczone do grafiki 3D.
- **Wzory +USERS** korzystają z [rekonstrukcji rysunku autora i alfabetu](../../eplususers/type3d/README.md). Modele Atelier mają indywidualne tekstury proceduralne. Tła wydm i ogrodu utworzono przy użyciu OpenAI ImageGen. Daty i miejsca w szablonach są przykładowe.

## Rozwój i testy

Pliki są statyczne. Serwuj katalog repozytorium przez HTTP z obsługą modułów JS. Do wejścia w galerii służą fragmenty adresu `#modele-A` do `#modele-Z` zgodnie z kluczami w `design.mjs`. Edytor działa w Canvas 2D z programowym renderowaniem trójkątów i buforem głębokości. Eksporter GLB współdzieli siatki i mapy wielokrotnie używanych liter.

Z katalogu głównego wykonaj poniższe polecenia. Do testu potrzebujesz Playwright oraz Chromium, a do przebudowy artykułu także Pandoc.

```sh
node blog/build.mjs
CHROMIUM_PATH=/usr/bin/chromium node eplususers/check-letters.cjs
node blog/letters/offline.mjs /tmp/Plususers-Pracownia.html
```

W katalogu `eplususers/type3d` można odtworzyć alfabet poleceniem `python studio_fonts.py`, a eksponaty galerii poleceniem `python atelier.py`. Użyj środowiska opisanego w [instrukcji](../../eplususers/type3d/README.md). Do generowania napisów poza przeglądarką służy [umiejętność plususers-3d-type](../../.agents/skills/plususers-3d-type/SKILL.md).
