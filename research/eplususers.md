# Kiedy w ChatGpu pojawiła się rejestracja wieloosobowa?

**15 lipca 2024 r. o 01:37:23 czasu polskiego** w README pojawiło się zdanie „+users jest to rejestracja wieloosobowa”. [Zmiana na GitHubie](https://github.com/teslaeco/ChatGpu/commit/22a8407e01ced7f8c1e0e9328ae460f26c5b93b9) dokumentuje pomysł i jego ówczesną nazwę. W badanej historii nie znalazłem dosłownej nazwy `eplususers`.

## Wcześniejszy projekt EPLUSUSER

Na przekazanym przez autora zrzucie wpisu profilu `terraforming_planet` widnieje data **12 marca 2023 r.** Baner ma napis EPLUSUSER, a podpis dotyczy rejestracji wielu osób. Autor opisuje obie grafiki jako własne prace wykonane w GIMP-ie, a dawny HTML jako napisany samodzielnie, bez pomocy AI. Data zrzutu wpisu nie określa dnia powstania pierwszego pliku HTML.

[Zachowany widok białego projektu](../eplususers/public/plususers-archiwum.png) pochodzi ze zrzutu repozytorium Terraforming-Planet. Ma rozmiar 576 × 325 pikseli. Dzisiejszy formularz i trójwymiarowa typografia to nowe realizacje według tego wzoru. Źródłowy kod dawnej strony pozostaje nieodnaleziony.

## Chronologia

| Czas w Polsce | Co widać w zmianie | Źródło |
| --- | --- | --- |
| 10.01.2024, 19:50:06 | Pierwsza wersja README opisuje hipotetyczny cel wygenerowania miliona klatek w 24 godziny na 12 kartach NVIDIA. | [3e5f473](https://github.com/teslaeco/ChatGpu/commit/3e5f473cc861b74725180aec59dbd28e1a014a13) |
| 11.01.2024, 13:33:54 | Autor dodaje symulację kolejki z 12 wątkami i `time.sleep(1)`. Brakuje pomiaru wydajności GPU. | [4e562b3](https://github.com/teslaeco/ChatGpu/commit/4e562b398ee7e39ea56b9c900368af044494dcbc) |
| 15.07.2024, 01:36:50 | Pierwsza wzmianka o `+users` w opisie odnośnika do grafiki. | [8fcec93](https://github.com/teslaeco/ChatGpu/commit/8fcec93a6620e7fa03b9fdcc739d1d87e20c044f) |
| 15.07.2024, 01:37:23 | 33 sekundy później autor wyjaśnia, że chodzi o szybką rejestrację wielu osób. | [22a8407](https://github.com/teslaeco/ChatGpu/commit/22a8407e01ced7f8c1e0e9328ae460f26c5b93b9) |
| 15.07.2024, 01:39:15 | Autor doprecyzowuje, że przewidywał tę funkcję w swoim systemie operacyjnym. | [c96c753](https://github.com/teslaeco/ChatGpu/commit/c96c753047ea88b681d468870ab9e834d810e3e3) |
| 09.12.2024, 11:16:17 | Pierwsza wersja README w Terraforming-Planet/.github zawiera ten sam opis i ten sam [załącznik +users](https://github.com/user-attachments/assets/67fbe3db-515d-4576-ab0d-1536004077e3). | [a4acc37](https://github.com/Terraforming-Planet/.github/blob/a4acc37172182f384e2fd7034f6f58425a96a366/README.md#L10-L13) |

W lipcu w Polsce obowiązywał czas letni. W UTC wpis z opisem funkcji ma datę **14 lipca 2024 r., 23:37:23**. To wyjaśnia możliwą różnicę jednego dnia na stronach wyświetlających daty w innych strefach.

## Porównanie z „lugeai”

Na [profilu GitHub o takiej nazwie](https://github.com/lugeAi) nie było publicznych repozytoriów. [Wyszukiwanie repozytoriów](https://github.com/search?q=lugeai&type=repositories) również nie wskazało projektu. Nie udało się potwierdzić związku tego profilu z rejestracją grupową. Do porównania dat potrzebny jest link do konkretnego wpisu lub oficjalna nazwa produktu i wydawcy. Sama data zmiany README nie rozstrzyga, kto pierwszy wdrożył podobną funkcję.

## Tomorrowland Belgium 2027

**Nie udało się potwierdzić zasad dla grup na edycję 2027.** Przy planowaniu wyjazdu warto oddzielnie sprawdzić termin i warunki rejestracji, limit zakupu na osobę lub konto, dostępność pakietów grupowych i zasady przypisywania biletów uczestnikom. Wspólna lista osób w aplikacji nie potwierdza zgłoszenia grupy ani rezerwacji miejsc u organizatora.

Punkty do sprawdzenia u organizatora to [strona biletowa Tomorrowland Belgium](https://belgium.tomorrowland.com/en/tickets/) i [centrum pomocy Tomorrowland](https://faq.tomorrowland.com/hc/en-us). Przy próbie odczytu obu witryn pośrednik sieciowy zwrócił HTTP 403. Z tego wyniku nie można wnioskować, czy regulamin już opublikowano.

## Jak zweryfikować daty

Sprawdziłem 44 commity do [wersji ad89d3d](https://github.com/teslaeco/ChatGpu/tree/ad89d3d16053e4defce01c5adf1506d4ee48fca7), odpowiadającej w czasie sprawdzenia zdalnej gałęzi `main`. Daty autora i zatwierdzenia w Git zgadzają się z metadanymi pięciu podlinkowanych zmian na GitHubie. Nie ustalają dokładnej chwili publicznego udostępnienia repozytorium ani daty wpisu na innej platformie. W przypadku grafiki potwierdzono tekst odnośnika w README. Odczyt samego załącznika zablokował pośrednik sieciowy.

```bash
git log ad89d3d16053e4defce01c5adf1506d4ee48fca7 --reverse \
  --format='%H %aI %cI' -i -G '(\+users|eplususers|rejestracja wieloosobowa)' -- .
git show 8fcec93 22a8407 c96c753 -- README.md
```
