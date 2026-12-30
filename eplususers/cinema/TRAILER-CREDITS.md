# +USERS · Litery i żywioły

## Nagrania terenowe wykorzystane w zwiastunie

Oryginalne efekty syntezowane dla +USERS uzupełniliśmy poniższymi nagraniami. Do filmu wybraliśmy fragmenty, dopasowaliśmy tempo i wysokość dźwięku, zmieniliśmy panoramę i dynamikę oraz połączyliśmy nagrania z lektorem. Zwiastun nie zawiera muzyki.

| Nagranie | Autor | Licencja podana przez dystrybutora |
|---|---|---|
| [Storm](https://freesound.org/people/digifishmusic/sounds/41739/) | Digifish music, montaż Porrumentzio | CC BY |
| [Waves](https://freesound.org/people/Luftrum/sounds/48412/) | Luftrum, montaż Porrumentzio | CC BY |
| [Wind](https://freesound.org/people/felix.blume/sounds/217506/) | felix.blume, montaż Porrumentzio | [CC0](https://creativecommons.org/publicdomain/zero/1.0/) |
| [Stream](https://freesound.org/people/gluckose/sounds/333987/) | gluckose | [CC0](https://creativecommons.org/publicdomain/zero/1.0/) |
| [Fireplace](https://soundbible.com/1543-Fireplace.html) | ezwa | Domena publiczna |
| [Wind](https://freesound.org/people/InspectorJ/sounds/376415/) | InspectorJ | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| [Heavy Rain](https://github.com/minetest-mods/mymonths/tree/master/sounds) | Q.K. | [CC0](https://creativecommons.org/publicdomain/zero/1.0/) |
| [Hail](https://freesound.org/people/ikayuka/sounds/240742/) | ikayuka | [CC0](https://creativecommons.org/publicdomain/zero/1.0/) |

Pierwszych pięć nagrań pochodzi z [Blanket](https://github.com/rafaelmardojai/blanket/blob/88127f234de8471d5593dc482e2f2fddf1981045/SOUNDS_LICENSING.md). Dla „Storm” i „Waves” wykaz podaje nazwę licencji Creative Commons Uznanie autorstwa (CC BY) bez numeru wersji. Linki w tabeli prowadzą do kart oryginałów. Ostatnie trzy nagrania pochodzą z [Regional Weather](https://github.com/t-affeldt/regional_weather/blob/e1616762104d1fae38c9974d95d64592cb5d5561/README.md#sounds).

## Narracja polska

Głos powstał lokalnie w Piper TTS 1.9.3 i ONNX Runtime 1.32.0. Użyliśmy modelu [pl_PL-mc_speech-medium z pakietu Sherpa ONNX](https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/vits-piper-pl_PL-mc_speech-medium.tar.bz2), w pełnej precyzji z próbkowaniem 22 050 Hz. Karta modelu wskazuje [zbiór MC Speech](https://www.kaggle.com/datasets/czyzi0/the-mc-speech-dataset) na licencji CC0 i dostrojenie z bazy Lessac. Nie podaje osobnej licencji wag. Do filmu trafił wyłącznie głos po korekcji barwy, łagodnym obniżeniu tonu, złagodzeniu syczenia i wyrównaniu dynamiki.

| Czas w sekundach | Tekst |
|---|---|
| 0,850–2,519 | Na początku był rysunek. |
| 4,000–5,281 | Potem przyszedł wiatr. |
| 8,300–9,451 | Jedna iskra. |
| 13,000–13,756 | I nagle… |
| 14,200–15,886 | wszystko unosi się w górę. |
| 20,450–21,361 | Plus Users. |
| 21,530–23,482 | Każdy znak ma swoją historię. |

## Jak odtworzyć miks

Potrzebujesz Pythona 3, NumPy, SciPy oraz FFmpeg z filtrem ebur128. Przygotuj w katalogu roboczym 24-sekundowy plik `voice.wav` z narracją zsynchronizowaną z filmem. Oryginalny podkład głosowy to mono PCM 24 bity, 48 kHz, −17,64 LUFS i −2,84 dBTP. W katalogu `eplususers/cinema` wykonaj poniższe polecenia.

```sh
python3 trailer_sound.py "$WORK/sfx.wav"
python3 trailer_mix.py "$WORK" --fetch
```

Zmienna `WORK` wskazuje katalog roboczy. Przy pierwszym uruchomieniu opcja `--fetch` pobiera wyłącznie osiem plików z podanych rewizji repozytoriów. Skrypt sprawdza ich sumy SHA-256. Z gotowym katalogiem `field` można pominąć tę opcję i odtworzyć miks bez sieci. Plik wynikowy `mix.wav` ma dwa kanały, częstotliwość próbkowania 48 kHz i rozdzielczość 24 bitów.
