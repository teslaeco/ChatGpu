# +USERS • Ziemia widziana z orbity

Finał trwa 5,5 sekundy. Na tle obracającej się Ziemi widać wizję dziesięciu zielonych dolin. Ich przebieg wymyślono na potrzeby filmu. Wizualizacja nie stanowi prognozy klimatycznej ani mapy planowanych inwestycji. Inspiracją są [scenariusz o tworzeniu gór i dolin](https://github.com/teslaeco/Terraforming-Planet-Mont-and-rivers-Solutions-/blob/63c9da2ba6561c48a7238a27b5462f8f8b54e7b7/README.md#L61-L85) oraz [przykład pustyń Egiptu](https://github.com/Terraforming-Planet/Solution/blob/c7be1ed86c33dbdd0daa3ce07401cb826f689be1/README.md#L16).

## Dane i autorstwo

- Tekstura powierzchni Ziemi pochodzi z [NASA Earth Observatory, Blue Marble Next Generation](https://earthobservatory.nasa.gov/features/BlueMarble), dzięki uprzejmości NASA. Użyto mapy `bmng.jpg` o wymiarach 5400 × 2700 z pakietu [basemap-data 2.0.0](https://pypi.org/project/basemap-data/2.0.0/). W filmie zmieniono barwy, oświetlenie, cieniowanie i roślinność.
- Do rozmieszczenia świateł miast wykorzystano zmodyfikowane dane [GeoNames](https://www.geonames.org/) na licencji [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), udostępnione przez [geonamescache 3.0.0](https://pypi.org/project/geonamescache/3.0.0/). Natężenie światła symulowane jest na podstawie położenia i liczby mieszkańców.
- Niebo, chmury, świt, pasma zieleni i światła nocne są generowane proceduralnie. Dane satelitarne nie przedstawiają aktualnej pogody. Źródła ilustracji nie oznaczają poparcia projektu przez NASA ani GeoNames.

## Renderowanie

Z katalogu `eplususers/cinema` uruchom `bash earth.sh /tmp/earth-work /tmp/earth.mp4`. Wymagane są Python z pip, g++ z obsługą C++17 i OpenMP oraz FFmpeg z libx264. Skrypt pobiera dwa pakiety danych z PyPI, rozpakowuje mapę i wykaz miast, kompiluje renderer i zapisuje 132 klatki 1920 × 1080 przy 24 kl./s bez ścieżki audio. Istniejący plik wynikowy zostanie nadpisany.

## Informacja licencyjna pakietów danych

~~~
Copyright (c) 2011 Jeffrey Whitaker

Permission is hereby granted, free of charge, to any person obtaining
a copy of this software and associated documentation files (the
"Software"), to deal in the Software without restriction, including
without limitation the rights to use, copy, modify, merge, publish,
distribute, sublicense, and/or sell copies of the Software, and to
permit persons to whom the Software is furnished to do so, subject to
the following conditions:

The above copyright notice and this permission notice shall be
included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE
LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION
OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION
WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

~~~

~~~
Copyright (C) 2021 by Ramiro Gómez (https://ramiro.org/)

Permission is hereby granted, free of charge, to any person obtaining a copy of
this software and associated documentation files (the "Software"), to deal in
the Software without restriction, including without limitation the rights to
use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of
the Software, and to permit persons to whom the Software is furnished to do so,
subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS
FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR
COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER
IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN
CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

~~~
