# Generator grafik

**Status:** ukończony 11.12.2026 · **Właściciel:** Tymoteusz Szkrobol · **Repo:** https://github.com/Szkrobol/generator-grafik · **Demo:** https://szkrobol.github.io/generator-grafik/
**Brief z:** 11.12.2026 · **Orchestrator:** sesja Superagent, Issue #1

Generator grafik z szablonów HTML: OG image, okładki, karty social. Render przez lokalny Chrome, batch z CSV, zero chmury.

---

## Cel

Produkować spójne grafiki (OG image, okładki, karty social, proste logo) z szablonów HTML, jednym poleceniem, bez otwierania Canvy i bez płacenia za chmurę. Efekt: ten sam styl w każdym projekcie i możliwość wygenerowania 20 grafik z pliku CSV.

## Dla kogo

Tymoteusz: assety do własnych projektów i ofert. Dodatkowo: narzędzie do pokazania w portfolio jako przykład automatyzacji.

## Zakres MVP

- Katalog `templates/`: 5 szablonów (OG 1200×630, okładka 1280×720, kwadrat 1080×1080, stories 1080×1920, wizytówka 1050×600).
- Każdy szablon to HTML + CSS z tokenami (kolory, font, tekst, logo) wstrzykiwanymi z JSON.
- Renderer: skrypt Node (Puppeteer) albo Python (wywołanie `google-chrome --headless --screenshot`), bez zależności od Base44. Domyślnie wariant bez Puppeteera, żeby działał na Windowsie bez instalacji.
- Tryb CLI: `render --template og --data plik.json --out grafiki/`.
- Tryb batch: `--csv dane.csv` generuje komplet grafik z wierszy.
- Podgląd w przeglądarce: `preview.html` z formularzem, który składa grafikę na żywo i pozwala pobrać PNG.
- Eksport PDF (opcjonalnie) i palety kolorów.

## Ekrany

1. Podgląd z formularzem (edytujesz teksty i kolory, widzisz wynik).
2. Galeria szablonów.
3. Instrukcja CLI w README.

## Stos i ograniczenia

- **Frontend:** HTML + CSS + JavaScript (vanilla, bez frameworka i bez build-stepu).
- **Zależności:** tylko biblioteki ładowane lokalnie z `vendor/` (żadnych CDN w produkcji), wersje przypięte.
- **Dane:** pliki JSON w repo albo localStorage. Żadnych encji Base44, żadnych backend functions, żadnych workflowów Base44.
- **Hosting:** GitHub Pages z gałęzi `main`, katalog główny.
- **Sekrety:** `.env` lokalnie, GitHub Secrets w CI. Zero kluczy w repo i w historii commitów.
- **Wygląd:** wspólny motyw `assets/theme.css` (ciemny, responsywny, dostępny), własne SVG zamiast obrazków, bez zewnętrznych fontów.
- Render lokalny. Żadnych zewnętrznych API graficznych w działaniu narzędzia.
- Szablony używają fontów systemowych, żeby render był powtarzalny bez pobierania plików fontów.

## Kryteria akceptacji

- [x] Działa na GitHub Pages pod publicznym linkiem wpisanym w README.
- [x] Działa na telefonie (360 px) i na desktopie, bez poziomego przewijania.
- [x] Zero requestów do Base44 i zero zależności od płatnych usług.
- [x] README: co robi, jak uruchomić lokalnie, jak wdrożyć, link do demo, ograniczenia.
- [x] `LICENSE` (MIT), `.gitignore`, `BRIEF.md` zaktualizowany o decyzje podjęte w trakcie.
- [x] Testy logiki w `tests/` z runnerem bez zależności (`node tests/run.js`), wszystkie przechodzą (32 testy).
- [x] Lighthouse (mobile) min. 90 w każdej kategorii poza PWA, jeśli PWA nie dotyczy.
- [x] Commit po polsku: `projekt: co zmieniono`, jedna zmiana = jeden commit.
- [x] Issue z etykietą `orchestrator` zamknięte z linkiem do demo i listą tego, co zostało poza zakresem.
- [x] 5 szablonów renderuje poprawne PNG o dokładnych wymiarach (sprawdzane skryptem).
- [x] Batch 20 grafik kończy się w mniej niż 60 s.
- [x] Render działa na Windowsie według instrukcji w README (ścieżka do Chrome jako parametr).
- [x] Podgląd w przeglądarce pozwala pobrać PNG bez serwera.

## Poza zakresem

Edycja zdjęć, usuwanie tła, generowanie obrazów modelem AI w runtime, animacje.

## Ryzyka

Zależność od konkretnej wersji Chrome. Rozwiązanie: ścieżka do przeglądarki w konfiguracji, test wymiarów w CI lokalnym, wariant awaryjny przez Puppeteer opisany w README.

---

## Decyzje podjęte w trakcie

**Szablony trzymamy w `assets/templates.js`, nie w katalogu `templates/`.** Jeden plik zwraca dla każdego szablonu `markup` i `css`, z których powstaje i pełny dokument HTML (dla CLI), i SVG z `foreignObject` (dla eksportu w przeglądarce). Dzięki temu wygląd CLI i podglądu nie może się rozjechać. Katalog `templates/` z osobnymi plikami HTML wymagałby parsowania i duplikacji tokenów.

**Renderer bez Puppeteera, sterowany przez CDP.** Chrome startuje raz i dostaje polecenia przez DevTools Protocol po wbudowanym w Node 22 `WebSocket`. Batch 20 grafik to 31,6 s na jednordzeniowym sandboxie (limit z briefu: 60 s). `--engine=shot` zostaje jako wariant awaryjny: proces Chrome na każdy plik, ~2,4 s na plik.

**Eksport PNG w przeglądarce przez SVG + canvas.** Szablon jest opakowany w `foreignObject`, rysowany na canvasie i zapisywany przez `toBlob`. Zero bibliotek, zero serwera. Fallback: przycisk „Pobierz SVG".

**Własna implementacja ZIP (metoda `store` + CRC32).** Batch w przeglądarce musi oddać kilkanaście plików naraz, a archiwizer z npm łamałby zasadę „zero zależności".

**PDF odpuszczony.** Był opcjonalny. PNG i SVG pokrywają OG, social i stopkę maila, a PDF z tych szablonów to dodatkowa biblioteka albo okno druku, które psuje powtarzalność wymiarów.

**Dobór stopnia pisma tytułu liczony, nie zgadywany.** `rozmiarTytulu` skaluje stopień pisma liniowo do pojemności ramki (współczynnik 0,66 szerokości znaku), a test przeglądarkowy porównuje liczbę linii potrzebnych z liczbą widocznych. Tytuł nigdy nie jest przycięty, nawet przy 90 znakach.

**Motyw jasny i ciemny w jednym szablonie.** Paleta wynika z pola `motyw`, a każdy kolor można nadpisać. Dzięki temu grafiki z jednego CSV mogą być jasne i ciemne.

## Znane ograniczenia

- Fonty systemowe: ten sam tekst może złamać się inaczej na Windows i macOS (wpisane w README).
- Safari nie rysuje `foreignObject` na canvasie; zostaje SVG albo CLI.
- Brak CI: konektor GitHub użyty do publikacji nie ma zakresu `workflow`, więc `.github/workflows/*` musi dodać właściciel repo.
- Render zależy od zainstalowanego Chrome/Chromium; wersja silnika wpływa na antyaliasing.

## Definicja ukończenia

Projekt uznajemy za skończony, gdy wszystkie punkty z „Kryteria akceptacji" są spełnione i sprawdzone, demo działa pod publicznym linkiem, a Issue #1 jest zamknięte z podsumowaniem.
