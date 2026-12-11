# Generator grafik

Pięć szablonów HTML → PNG: OG image, okładka, kwadrat social, stories i wizytówka. Jeden plik danych, komplet grafik. Render lokalny w Chrome, batch z CSV, podgląd i eksport w przeglądarce. Zero chmury, zero konta, zero zależności npm.

**Demo:** https://szkrobol.github.io/generator-grafik/ · **Licencja:** MIT · **Status:** działa

## Co to robi

- **5 szablonów** o stałych wymiarach: `og` 1200×630, `okladka` 1280×720, `kwadrat` 1080×1080, `stories` 1080×1920, `wizytówka` 1050×600.
- **Tokeny w danych:** tytuł, podtytuł, nadtytuł, autor, rola, e-mail, telefon, strona, stopka, znak (logo), odznaka, 5 kolorów, wzorek tła, motyw jasny/ciemny.
- **Podgląd w przeglądarce:** edytujesz pola, widzisz grafikę na żywo, pobierasz PNG albo SVG. Bez serwera, bez instalacji.
- **Pack jednym kliknięciem:** ZIP z pięcioma grafikami z aktualnych danych.
- **Batch CSV:** jeden wiersz = jeden zestaw grafik, `szablon=wszystkie` daje 5 plików na wiersz. Eksport ZIP w przeglądarce albo z terminala.
- **Renderer CLI:** `node tools/render.js` renderuje pojedynczy szablon, cały pack albo cały CSV. Wynik to PNG o dokładnych wymiarach.

Czego nie robi: edycji zdjęć, usuwania tła, generowania obrazów modelem AI, animacji.

## Demo

https://szkrobol.github.io/generator-grafik/

## Uruchomienie lokalne

Podgląd w przeglądarce to statyczne pliki. Wystarczy dowolny serwer plików:

```bash
git clone https://github.com/Szkrobol/generator-grafik.git
cd generator-grafik
python -m http.server 8000
# otwórz http://localhost:8000
```

Katalog `data/` jest pobierany przez `fetch` (przycisk „Wstaw przykład" w zakładce Batch), więc otwarcie `index.html` wprost z dysku (`file://`) zablokuje tylko tę jedną funkcję. Reszta, w tym eksport PNG, działa też z pliku.

Renderer CLI wymaga **Node 22+** (wbudowany `WebSocket`, bez `npm install`) i **Chrome lub Chromium**.

```bash
node tools/render.js --list
node tools/render.js --template og --data data/przyklad.json --out grafiki/
node tools/render.js --template wszystkie --data data/przyklad.json --out grafiki/
node tools/render.js --csv data/przyklad.csv --out grafiki/
```

### Windows

Chrome zwykle wystarczy wskazać raz:

```powershell
node tools/render.js --csv dane.csv --out grafiki --chrome "C:\Program Files\Google\Chrome\Application\chrome.exe"
```

albo przez zmienną środowiskową:

```powershell
$env:CHROME_PATH = "C:\Program Files\Google\Chrome\Application\chrome.exe"
node tools/render.js --template kwadrat --data data/przyklad.json
```

Jeśli Chrome nie jest w `PATH`, skrypt szuka go także w `Program Files`, `Program Files (x86)` i `%LOCALAPPDATA%`, a w ostateczności próbuje Microsoft Edge (Chromium).

### Opcje renderera

| Opcja | Znaczenie |
| --- | --- |
| `-t, --template <id>` | `og`, `okladka`, `kwadrat`, `stories`, `wizytowka` albo `wszystkie` (domyślnie) |
| `-d, --data <plik>` | dane JSON: obiekt albo tablica obiektów |
| `--csv <plik>` | dane CSV, nagłówki polskie lub angielskie |
| `-o, --out <katalog>` | katalog wyjściowy (domyślnie `grafiki/`) |
| `--chrome <ścieżka>` | ścieżka do Chrome/Chromium/Edge |
| `--engine <cdp\|shot>` | `cdp` = jedna instancja Chrome (domyślnie, szybko), `shot` = proces na plik (wariant awaryjny) |
| `--scale <1-3>` | skala pikseli, domyślnie 1 (dokładne wymiary szablonu) |
| `--keep-html` | zostawia pliki HTML obok PNG (debugowanie) |
| `--quiet` | tylko podsumowanie |
| `-l, --list` | lista szablonów z wymiarami |

### Format CSV

Pierwszy wiersz to nagłówki. Separator wykrywany automatycznie (średnik, przecinek, tabulator), cudzysłowy obsługiwane, BOM i CRLF też.

```csv
szablon;tytul;podtytul;autor;akcent;motyw
wszystkie;Strona dla OZE;Audyt i wdrożenie;Tymoteusz Szkrobol;#4f8cff;ciemny
og;Kalkulator pompy ciepła;Ile prądu zostaje w kieszeni;Tymoteusz Szkrobol;#2563eb;jasny
```

Kolumny: `szablon`, `tytul`, `podtytul`, `nadtytul`, `stopka`, `autor`, `rola`, `email`, `telefon`, `strona`, `logo`, `odznaka`, `akcent`, `akcent2`, `tlo`, `tekst`, `przygaszony`, `wzorek`, `motyw`. Nazwy angielskie (`template`, `title`, `subtitle`, `eyebrow`, `footer`, `author`, `role`, `accent`, `bg`, `text`, `muted`, `pattern`, `theme`) też działają.

## Jak to jest zbudowane

```
.
├── index.html          # aplikacja: podgląd, galeria, batch, CLI
├── assets/
│   ├── lib.js          # czysta logika: dane, kolory, CSV, slug, ZIP, CRC32, PNG
│   ├── templates.js    # 5 szablonów (markup + CSS), dokument HTML i SVG
│   ├── app.js          # interfejs: formularz, podgląd, eksport, batch
│   ├── app.css         # układ aplikacji
│   └── theme.css       # wspólny motyw (ciemny/jasny, fonty systemowe)
├── data/
│   ├── przyklad.json   # dane przykładu
│   └── przyklad.csv    # 4 wiersze × 5 szablonów = 20 grafik
├── tools/render.js     # renderer CLI (Chrome + CDP, zero npm)
├── tests/
│   ├── run.js          # 32 testy logiki (node tests/run.js)
│   ├── przeglad.html   # strona testowa
│   └── przeglad.js     # 74 sprawdzenia w Chrome (node tests/przeglad.js)
├── BRIEF.md            # zakres, kryteria akceptacji, decyzje
└── README.md
```

Trzy decyzje techniczne, które warto znać:

1. **Jedno źródło prawdy dla szablonów.** `templates.js` zwraca `markup` + `css`. CLI pakuje to w pełny dokument HTML i renderuje w Chrome. Przeglądarka robi z tego SVG z `foreignObject` i rysuje na canvasie, więc PNG wychodzi z tego samego kodu, bez serwera i bez biblioteki do canvasu.
2. **CDP zamiast Puppeteera.** Renderer startuje jedną instancję Chrome i steruje nią przez DevTools Protocol, korzystając z wbudowanego w Node 22 `WebSocket`. Batch 20 grafik to jedno uruchomienie przeglądarki, nie dwadzieścia. Gdy to nie zadziała, `--engine=shot` uruchamia Chrome na każdy plik.
3. **Własny ZIP.** Bez archiwizera z npm: implementacja metody `store` z CRC32 w `lib.js`, wspólna dla przeglądarki i Node.

## Testy

```bash
node tests/run.js        # logika: dane, kolory, CSV, szablony, ZIP, PNG, render CLI
node tests/przeglad.js   # Chrome: układ 360 i 1280 px, eksport PNG, brak przycięć
```

`tests/run.js` sprawdza m.in. kontrast tekstu (≥ 4,5), neutralizację HTML z danych, dokładne wymiary PNG wyrenderowanego przez CLI i brak odwołań do Base44 w kodzie produktu. `tests/przeglad.js` renderuje wszystkie 5 szablonów w przeglądarce i porównuje wymiary, sprawdza brak poziomego przewijania przy 360 px oraz czy długi tytuł nie jest przycięty.

## Wdrożenie

GitHub Pages z gałęzi `main`, katalog główny. Push do `main` publikuje zmiany w ciągu kilkudziesięciu sekund. Nie ma build-stepu, więc nic nie może się „nie zbudować".

Alternatywy bez zmiany kodu: Netlify, Cloudflare Pages, Vercel (katalog publikacji: `/`). Wszędzie działa, bo to statyczne pliki.

## Ograniczenia

- **Chrome albo Chromium musi być zainstalowany.** Render idzie przez przeglądarkę, więc wygląd zależy od jej silnika. Fonty są systemowe (`system-ui`, `ui-monospace`), więc ten sam tekst na Windows i macOS może złamać się w innym miejscu.
- **Eksport PNG w przeglądarce działa w Chrome, Edge i Firefoksie.** Safari ma problemy z `foreignObject` w SVG; wtedy zostaje przycisk „Pobierz SVG" albo renderer CLI.
- **PDF-a nie ma.** Brief dopuszczał go opcjonalnie; PNG i SVG pokrywają użycie (OG, social, stopka maila).
- **Brak CI.** Konektor GitHub użyty do publikacji nie ma zakresu `workflow`, więc pliki `.github/workflows/*` muszą dodać ręcznie właściciel repo. Testy uruchamia się lokalnie.
- **Bez podglądu na żywo w CLI.** CLI renderuje pliki; podgląd jest w przeglądarce.

## Zasady projektu

1. Zero zależności od Base44: żadnych encji, backend functions, workflowów ani hostingu Base44.
2. Zero sekretów w repo.
3. Bez frameworka i bez build-stepu. Biblioteki tylko z `vendor/`, gdyby kiedyś były potrzebne.
4. Dane w repo albo `localStorage`.
5. Test przed commitem.
6. Commit po polsku: `projekt: co zmieniono`.

## Licencja

MIT, szczegóły w [LICENSE](LICENSE). Zakres i kryteria akceptacji: [BRIEF.md](BRIEF.md).
