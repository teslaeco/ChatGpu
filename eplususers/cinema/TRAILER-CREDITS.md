# +USERS · Litery i żywioły oraz Od iskry do rzek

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

## Jak odtworzyć miks zwiastuna 24 s

Potrzebujesz Pythona 3, NumPy, SciPy oraz FFmpeg z filtrem ebur128. Do repozytorium dołączono zsynchronizowany głos [voice-pl.wav](voice-pl.wav). Oryginalny podkład głosowy to mono PCM 24 bity, 48 kHz, −17,64 LUFS i −2,84 dBTP. W katalogu `eplususers/cinema` wykonaj poniższe polecenia.

```sh
WORK=$(mktemp -d /tmp/plususers-audio.XXXXXX)
cp voice-pl.wav "$WORK/voice.wav"
python3 trailer_sound.py "$WORK/sfx.wav"
python3 trailer_mix.py "$WORK" --fetch
```

Zmienna `WORK` wskazuje katalog roboczy. Przy pierwszym uruchomieniu opcja `--fetch` pobiera wyłącznie osiem plików z podanych rewizji repozytoriów. Skrypt sprawdza ich sumy SHA-256. Z gotowym katalogiem `field` można pominąć tę opcję i odtworzyć miks bez sieci. Plik wynikowy `mix.wav` ma dwa kanały, częstotliwość próbkowania 48 kHz i rozdzielczość 24 bitów.

## Od iskry do rzek · dodatkowe 42 sekundy

Pierwsze 24 sekundy pochodzą ze zwiastuna opisanego powyżej. [Instrukcja montażu](README.md#montaż-pełnej-wersji) obejmuje cały film i [polskie napisy](../public/planeta-pl.vtt).

### Obraz

Tła [pracowni](atelier.png), [sceny festiwalowej](stage.png) i [wydm](dune.png) wygenerowano w OpenAI ImageGen. [Renderer festiwalu](festival.cjs) animuje bryły liter z [alfabetu +USERS](../type3d/alphabet.glb), światła i konfetti. [Animacja dolin](valleys.cpp) ilustruje wizję dziesięciu rzek i zazielenienia brzegów.

W [ujęciu orbitalnym](earth.cpp) wykorzystano zmodyfikowaną teksturę [NASA Blue Marble Next Generation](https://earthobservatory.nasa.gov/features/BlueMarble) oraz dane miast [GeoNames](https://www.geonames.org/) na licencji [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Światła wyliczono z położenia miast i liczby mieszkańców. [Opis danych, zmian i licencji](earth.md) zawiera też odsyłacze do koncepcji Terraforming Planet. Trasy rzek są fikcyjne.

### Muzyka i efekty

Oryginalną muzykę do tego filmu skomponowano i zsyntetyzowano w [festival_music.py](festival_music.py). Od 24. sekundy słychać fortepian elektryczny, rytm hip-hopowy, bas 808 i skrecze, a dalej rytm klubowy w tempie 128 BPM i przejście drum and bass. W finale muzyka cichnie pod głosem. Wszystkie partie powstały w kodzie, również dźwięk wirtualnej płyty. Nie wykorzystano cudzych utworów ani sampli muzycznych.

[festival_fx.py](festival_fx.py) syntezuje przelewanie czekolady, szelest folii, lądowanie pralinek i fajerwerki. Do okrzyków, oklasków i przyrody użyto fragmentów poniższych nagrań na licencji [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Dopasowano ich poziom, panoramę, tempo i pogłos.

| Nagranie | Autor | Źródło pliku |
|---|---|---|
| [Crowd Cheering](https://freesound.org/s/730908/) | SoundBiterSFX | [yiri-star](https://github.com/laolaomove-okok/yiri-star/blob/4b5906926eaf65f6cf4db12fe4ea7559f78d9162/README.md) |
| [Applause about 25-50 people #1](https://bigsoundbank.com/applause-about-25-50-people-1-s0812.html) | Joseph Sardin, BigSoundBank | [SoundDeck](https://github.com/tilakp/SoundDeck/blob/c151a6df22f5c60ca27f210bbe8dd385cd0ec027/README.md) |
| [Birds](https://freesound.org/people/kvgarlic/sounds/156826/) | kvgarlic, montaż Porrumentzio | [Blanket](https://github.com/rafaelmardojai/blanket/blob/88127f234de8471d5593dc482e2f2fddf1981045/SOUNDS_LICENSING.md) |

[river-voice.wav](river-voice.wav) zawiera 19,5 s polskiej narracji tym samym głosem Piper MC Speech, syntezowane krople oraz nagrania ptaków, [wiatru](https://freesound.org/people/felix.blume/sounds/217506/) i [strumienia](https://freesound.org/people/gluckose/sounds/333987/). Wiatr i strumień pochodzą z opisanej wyżej kolekcji Blanket. Ten plik zawiera już efekty przyrodnicze. Podczas montażu dołączamy go po 22,5 s dźwięków festiwalu. Program łączy obie części z muzyką w `combined.wav` o długości 42 s, stereo PCM 24 bity, 48 kHz.

| Czas od początku filmu | Tekst |
|---|---|
| 47,150–49,196 s | A gdyby te światła stały się wodą? |
| 51,500–53,578 s | Dziesięć rzek na pustyniach. |
| 55,500–56,511 s | Najpierw woda. |
| 57,280–58,849 s | Potem wraca zieleń. |
| 60,650–63,566 s | Tak wyobrażamy sobie przyszłość naszej planety. |
