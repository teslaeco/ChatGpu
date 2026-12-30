---
name: plususers-3d-type
description: "Twórz polskie napisy i litery 3D, logotyp +USERS, kolorowe materiały i tekstury na znakach oraz typografię okładek i zaproszeń. Używaj przy prośbach o modele GLB, warianty kroju, połysk, metal, czekoladę lub neon i podglądy PNG."
---

# Litery 3D +USERS

Zacznij od dokładnego tekstu użytkownika. Zachowaj wielkość liter, polskie znaki, interpunkcję i kolejność wierszy. Ustal format z kontekstu. Przy okładce lub zaproszeniu rozdziel duży napis od małych informacji, takich jak data, miejsce i podpis. Nie wymyślaj danych wydarzenia.

## Przygotowanie

Uruchamiaj polecenia z głównego katalogu ChatGpu. Wykorzystaj istniejące środowisko z bibliotekami z `eplususers/type3d/requirements.txt` albo przygotuj je lokalnie.

```sh
python3.12 -m venv /tmp/plususers-type
. /tmp/plususers-type/bin/activate
python -m pip install -r eplususers/type3d/requirements.txt
```

Potrzebne są pliki DejaVu Sans Bold, Serif Bold i Sans Mono Bold z pakietu `fonts-dejavu-core` w `/usr/share/fonts/truetype/dejavu`. Dla innej lokalizacji użyj `--fonts-dir`. Wystarczy plik dla wybranego kroju.

## Model napisu

```sh
python .agents/skills/plususers-3d-type/scripts/letters.py 'Zażółć gęślą' \
  --line2 '+USERS 2027' --font serif --material metal --color '#D8A245' \
  --out /tmp/plususers-tytul.glb
```

- Dozwolone są dwa wiersze po maksymalnie 48 znaków. Drugi wiersz jest opcjonalny. Wybierz nowe miejsce zapisu dla każdej wersji.
- Wybierz `sans`, `serif` lub `mono`. Dokładny napis `+USERS` korzysta z konturów projektu z dwoma różnymi S, a plus stoi w wierszu. Do oryginalnego układu z plusem nad słowem użyj gotowego `eplususers/type3d/plus-users.glb`.
- Wybierz `matte`, `lacquer`, `metal`, `chocolate` lub `neon`. Zastosuj kolor sRGB `#RRGGBB`. W materiale metalicznym pokaż odbicia z dużego źródła światła. Dla neonu włącz poświatę w rendererze.
- Do `--texture` podaj lokalny obraz PNG, JPEG lub WebP do 16 MB i 24 megapikseli, z prawem do użycia. Obraz powtarza się na każdej literze. Domyślna biel zachowuje jego kolory, inny kolor je zabarwi. Przezroczystość otrzymuje białe podłoże. Dołącz informację o prawach do grafiki. Licencję konturów DejaVu skrypt osadza w GLB.
- Nowy krój jako cały alfabet wymaga sprawdzenia pełnego zestawu znaków. Skrypt generuje model wskazanego napisu. Do pracy nad pełnym alfabetem sprawdź `eplususers/type3d/README.md` i pracuj na kopii wyników.

## Okładka lub zaproszenie

Otwórz model w Blenderze albo skorzystaj z edytora `blog/letters/index.html` do interaktywnego projektu i eksportu GLB lub PNG. Dobierz proporcje do nośnika. Dla portretowego zaproszenia bez ustalonego formatu zacznij od 4∶5. Zostaw co najmniej 6% marginesu, oświetl fazy z boku i zachowaj kontrast z tłem. Wprowadź dane organizacyjne czytelnym krojem. Przy zamówieniu gotowej okładki lub zaproszenia wyrenderuj także całą kompozycję.

Skrypt sprawdza objętość siatek i ponownie otwiera wygenerowane dane. Przed wydaniem obejrzyj wynik w docelowym rozmiarze i na małej miniaturze. Sprawdź ogonki liter, odstępy, drugi wiersz i czytelność dat. Przekaż model i zamówione podglądy. Przy druku 3D zwróć uwagę na odrębne kropki, akcenty i wymaganą skalę fizyczną.
