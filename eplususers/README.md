# Plususers (+users)

## Trzy motywy

[Stary](../blog/Plususers-2023.html) odtwarza biały projekt z GIMP-a, [Nowy](../blog/Plususers.html) pokazuje bilet, a [LED 3D](../blog/Plususers-LED.html) dodaje studio liter. Motywy dzielą formularz. W starym motywie i w studiu dwa wiersze pozwalają dodać jedną lub dwie osoby jednocześnie. Błędny adres lub duplikat pozostawia całą listę bez zmian.

W **Historii** zobaczysz kopię rysunku +USERS i rekonstrukcję starszego baneru EPLUSUSER. Możesz też wczytać lokalnie własny obraz PNG, JPEG lub WebP do 16 MiB. W oknie LED 3D wpisz np. `Żywioły 8`, wybierz pustynię lub burzę i obserwuj, jak zmienia się wypełnienie jednego znaku. Włącz **Alfabet**, by wybrać pojedynczy znak. **Krople i parasolka** zatrzymuje pokaz na ujęciu po przejściu fali. Kliknij **Odtwórz**, by zobaczyć dalszy ruch kropel i wschód słońca. Przycisk **Efekty włączone** pozwala ukryć nakładki. Przycisk **Zwiastun z dźwiękiem** uruchamia osobny film Full HD ze ścieżką stereo. W sekcji **Pobierz** znajdziesz też wcześniejszy film HD. Spacja to odstęp. Po włączeniu systemowej redukcji ruchu odtwarzanie jest wstrzymane.

[Modele i licencja](type3d/README.md) · [Generowanie animacji](cinema/README.md). Dla pełnej wersji 3D otwórz [stronę](https://teslaeco.github.io/ChatGpu/blog/Plususers-LED.html) w przeglądarce z WebGL 2 lub uruchom lokalny serwer opisany niżej. Studio pobiera model i film pogodowy dopiero po włączeniu motywu. Przy niedostępności WebGL wyświetla uproszczony napis.

## Rejestracja grupowa

Pobierz [samodzielny formularz](../blog/Plususers.html) i otwórz go w przeglądarce z obsługą JavaScriptu. To samo okno otwiera przycisk **Otwórz formularz +users** w [artykule ChatGPU](../blog/2026-12-29-chatgpu.html) i w panelu lokalnym. Do formularza wystarczy przeglądarka.

1. Wybierz festiwal, firmę, firmę programistyczną, organizację, wycieczkę prywatną, wyjazd firmowy, szkołę lub turniej.
2. Wybierz **Wstaw 100 osób** na pustej liście albo wpisz imię, nazwisko, e-mail i opcjonalnie telefon. **Dodaj osobę** dopisuje ją do listy. Możesz też pobrać [przykładowy CSV dla trzech osób](example.csv). **Wczytaj CSV** obsługuje [format grupowy](#grupa-lub-drużyna) z osobnymi kolumnami imienia i nazwiska. Plik zawierający duplikat, błędny rekord lub przekraczający łącznie 2500 osób zostanie odrzucony w całości.
3. Wybierz **Przygotuj zamówienie** dla festiwalu lub **Przygotuj zaproszenia** dla innych grup. Otwórz wiadomość wybranej osoby, dokończ rejestrację i potwierdź udział. Każda osoba ma własny status. Wróć do listy, aby zobaczyć potwierdzenia. Zmiana rodzaju grupy usuwa dotychczasowe potwierdzenia.
4. **Wyczyść** po akceptacji usuwa tylko listę wybranej grupy. Zamknięcie okna zachowuje stan w pamięci bieżącej strony. Odświeżenie strony go usuwa.

Używaj fikcyjnych danych. To symulacja na jednym urządzeniu, w której można przełączać odbiorców. Formularz nie wysyła wiadomości ani danych formularza, nie tworzy kont, nie rezerwuje biletów i nie pobiera pieniędzy. Telefon nie trafia do podglądu wiadomości. Oryginalna grafika we wpisie pochodzi z zewnętrznego adresu GitHub. Podstawowy formularz działa offline. Do rozpoznawania zdjęć użyj strony HTTPS, serwera lokalnego albo pełnej wersji offline wygenerowanej przez `blog/offline.mjs`.

### Podział listy i odczyt zdjęć

Wybierz **Podziel listę na grupy**. Ustaw liczbę grup oraz miejsc w każdej, a następnie kliknij **Utwórz grupy**. Na pustej liście przycisk **Demo · 10 grup po 100 osób** doda tysiąc fikcyjnych uczestników. Każdą grupę można nazwać. Liczba miejsc we wszystkich grupach łącznie nie może przekroczyć 2500. Ręczne dopisywanie dotyczy wybranej grupy. Import rozdziela osoby kolejno od aktywnej grupy, przechodząc do pierwszej po ostatniej. Powtórzony adres w dowolnej grupie blokuje całą partię. Nowy podział zachowuje osoby, a po potwierdzeniu zeruje nazwy i potwierdzenia.

Wybierz **Zdjęcie lub TXT** i załącz plik UTF-8 do 2 MB albo JPG, PNG lub WebP do 16 MB. Jedna osoba zajmuje jeden wiersz, np. `Anna Nowak anna@example.test`. Uzupełnij adresy i popraw odczyt przed dodaniem. Najlepiej działa ostry kadr drukowanej listy z jednym wpisem na wiersz. Pismo ręczne i złożone tabele mogą wymagać przepisania. OCR uruchamia się lokalnie, pobiera pliki silnika i słowników (około 8,4 MiB) z tego samego serwera i sprawdza ich integralność. [Źródła i licencje OCR](public/ocr/NOTICE.txt).

![Okno z przykładową listą 100 osób](../blog/plususers-demo.png)

## Panel demonstracyjny szkoły

W katalogu `ChatGpu/eplususers` uruchom Node.js w wersji 24 lub nowszej. Wbudowany moduł `node:sqlite` wystarcza do pracy. Nie trzeba pobierać pakietów.

```sh
node server.mjs
```

Otwórz w przeglądarce lokalny adres IPv4 `127.0.0.1` na porcie `4179` na tej samej maszynie. Inny port możesz wybrać poleceniem `node server.mjs 4180`.

1. Wybierz **Przygotuj zaproszenia**. Program przetworzy przykładowy CSV z 2500 fikcyjnymi osobami w 100 zespołach. Pokaże czas importu i liczbę duplikatów.
2. Wybierz **Otwórz** w wierszu odbiorcy. Sprawdź rolę i grupę, zaznacz zgodę i wybierz **Przyjmij zaproszenie**. Panel zlicza zespoły, w których wszystkie 25 osób potwierdziło udział.
3. Wybierz **Cofnij** przy innym oczekującym zaproszeniu i potwierdź decyzję. Ponowny import tego samego CSV zachowa obie decyzje.

Tryby lidera i odbiorcy w panelu służą do demonstracji na jednym urządzeniu. Serwer używa osobnej bazy w pamięci i stałej listy fikcyjnych osób z domeny `example.test`. Nie ma dostępu przez HTTP do bazy programu wiersza poleceń. Panel nie pobiera nazwisk, adresów ani kodów zaproszeń. Zakończenie pracy serwera przez Ctrl+C usuwa stan demonstracji.

## Lokalna próba z plikiem CSV

Te polecenia wykonaj w tym samym katalogu. Używaj fikcyjnych danych. Pierwsze tworzy prywatny plik przykładowy. Drugie potwierdza uprawnienie lidera do przygotowania zaproszeń i wykonuje import.

```sh
node cli.mjs sample
node cli.mjs import .local/sample.csv --authorized
node cli.mjs stats
```

Plik UTF-8 do 2 MiB może zawierać przecinki albo średniki jako separator. Jeden rekord zajmuje jeden wiersz. Limit wynosi 2500 osób na import. Zapisz własny fikcyjny przykład w `.local/grupa.csv`, a następnie wykonaj `node cli.mjs import .local/grupa.csv --authorized`.

### Grupa lub drużyna

Podaj imię, nazwisko i adres e-mail w osobnych kolumnach. Nagłówki mogą być polskie lub angielskie. Możesz zmienić kolejność kolumn. Ten format nadaje rolę `member` i pozostawia placówkę oraz oznaczenie zespołu puste.

```csv
imię,nazwisko,email,telefon
Osoba,Testowa,grupa-a@example.test,+48 000 000 000
Uczestnik,Przykładowy,grupa-b@example.test,
```

```csv
firstName,lastName,email
Sample,Participant,group-c@example.test
```

Kolumna `telefon` lub `phone` jest opcjonalna. Można ją pominąć w całym pliku lub pozostawić puste pole w konkretnym wierszu. Numer powinien zawierać od 7 do 15 cyfr. Dozwolone są pojedyncze spacje lub łączniki między grupami cyfr i znak `+` na początku. Łączna długość imienia i nazwiska ze spacją wynosi maksymalnie 120 znaków.

Prywatna baza SQLite przechowuje osobno imię, nazwisko i podany telefon. Dane pozostają tam także po przyjęciu, cofnięciu lub wygaśnięciu zaproszenia. Numer telefonu nie trafia do skrzynki nadawczej, panelu ani komunikatów w terminalu. Program nie wykonuje połączeń ani nie wysyła SMS-ów.

### Klasa lub szkoła

Wcześniejsze nagłówki `name,email`, `name,email,role,school` i `name,email,role,school,group` nadal działają. Dwie kolumny oznaczają domyślną rolę `student` i placówkę „Szkoła”. Pozostałe role to `teacher`, `staff`, `leader` i `member`. Ostatnia kolumna może oznaczać klasę lub drużynę.

```csv
name,email,role,school,group
Osoba Testowa A,demo-a@example.test,teacher,Szkoła Przykładowa,7A
Osoba Testowa B,demo-b@example.test,student,Szkoła Przykładowa,7A
```

W prototypie jeden adres odpowiada jednemu zaproszeniu w całej bazie. Program usuwa skrajne spacje i porównuje adresy bez rozróżniania wielkości liter. Zachowuje pierwsze dane, także po cofnięciu lub wygaśnięciu zaproszenia. Jeśli wiersz jest błędny, odrzuca cały import. Nie podaje nazwisk ani adresów w komunikatach o błędach.

### Osobne potwierdzenie

W świeżej bazie identyfikatory rozpoczynają się od 1. Wygeneruj prywatną kopię pierwszej wiadomości testowej. Plik zawiera dane fikcyjnego odbiorcy i jednorazowy kod. Nie publikuj go.

```sh
node cli.mjs message 1
```

W roli odbiorcy sprawdź dane i treść zgody w prywatnym pliku. Wyłącznie po wyrażeniu osobnej zgody przekaż go programowi przez standardowe wejście.

```sh
node cli.mjs accept --consent < .local/1.json
```

W roli lidera można cofnąć drugie zaproszenie i sprawdzić pozostałe liczby.

```sh
node cli.mjs revoke 2
node cli.mjs stats
```

Każdy losowy kod działa tylko z przypisanym adresem przez 7 dni. Potwierdzenie i cofnięcie unieważniają kod oraz usuwają wiadomość z bazy nadawczej. Wyeksportowany plik JSON pozostaje na dysku. Usuń prywatne kopie po zakończeniu próby.

### Ograniczenia prywatności

Lokalny katalog `.local/` jest wykluczony z Git. SQLite przechowuje dane osobowe, skróty kodów i treść zaakceptowanej zgody. Skrzynka symulująca wysyłkę przechowuje też jawne kody do wykorzystania, cofnięcia lub pierwszego zapisu po wygaśnięciu. Dane na dysku nie są szyfrowane. Panel nie uwierzytelnia lidera ani tożsamości odbiorcy. Nie wystawiaj serwera publicznie i nie używaj prawdziwych danych uczniów. Do wdrożenia potrzebne są oddzielne konta i uprawnienia, bezpieczne doręczenie, weryfikacja prawnej podstawy przetwarzania oraz zasady retencji i usuwania danych.

## Testy i pomiar czasu

```sh
node --test test.mjs
node cli.mjs demo
```

Pomiar obejmuje odczyt treści CSV z pamięci, walidację, generowanie kodów i zapis transakcji SQLite. Polecenie `demo` wykonuje też drugi import do tej samej bazy w pamięci, aby sprawdzić usunięcie duplikatów. Czas zależy od sprzętu i obciążenia.

## Wyjazd firmowy lub turniej

Funkcja `eventPlan` w `event-plan.mjs` symuluje przygotowanie listy dla organizatora. Przykład dla 1000 osób jest w `test.mjs`. Każda osoba musi przyjąć zaproszenie oraz oddzielnie potwierdzić udział w danym wydarzeniu na aktualnych warunkach. Zmiana ceny lub warunków wymaga nowego numeru wersji. Dane o terminie, regulaminie i budżecie pochodzą z danych testowych. Wdrożenie wymagałoby autoryzowanego źródła tych danych i uwierzytelnionych potwierdzeń.

Kalkulator sprawdza okno zapisów, liczbę miejsc i budżet. Pokazuje plan jednego rozliczenia grupowego albo osobnych rozliczeń uczestników. Przy braku zasad zwraca `TERMS_REQUIRED`, a przy przekroczeniu limitu kieruje do oferty grupowej. Nie otwiera kart, nie rezerwuje miejsc i nie przekazuje danych ani pieniędzy. Nie ustalono warunków sprzedaży Tomorrowland 2027.

## Aktualizacja plików HTML

Wymagane są Node.js 24 i Pandoc. Z katalogu głównego repozytorium uruchom `node blog/build.mjs`. Powstaną `blog/Plususers.html`, `blog/Plususers-2023.html`, `blog/Plususers-LED.html` i `blog/2026-12-29-chatgpu.html`. Wszystkie wersje korzystają z tego samego modułu listy kontaktów, formularza i arkusza stylów co panel lokalny.

Opcjonalny test interfejsu wymaga pakietu Playwright i Chromium. Z katalogu repozytorium uruchom `node eplususers/check-ui.cjs`. Jeśli korzystasz z systemowego Chromium, ustaw zmienną `CHROMIUM_PATH` na ścieżkę do jego programu wykonywalnego.


Test list, importu i rozpoznawania zdjęć uruchom poleceniem `node eplususers/check-groups.cjs`. Test studia uruchom poleceniem `node eplususers/check-led.cjs`. Wymaga przeglądarki z WebGL 2 i obsługą wideo H.264.

Samodzielną stronę z modelami i wideo zaszytymi w pliku HTML możesz przygotować z katalogu repozytorium przez `node blog/offline.mjs /tmp/Plususers-LED.html`. Ten wariant działa również bez dostępu do serwera.
