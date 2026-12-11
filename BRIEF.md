# Generator grafik

**Status:** w budowie · **Właściciel:** Tymoteusz Szkrobol · **Repo:** https://github.com/Szkrobol/generator-grafik · **Demo:** https://szkrobol.github.io/generator-grafik/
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


- **Frontend:** HTML + CSS + JavaScript (vanilla, bez frameworka i bez build-stepu). Jeśli okaże się, że framework daje realną korzyść, decyzja musi być uzasadniona w README.
- **Zależności:** tylko biblioteki ładowane lokalnie z `vendor/` (żadnych CDN w produkcji), wersje przypięte.
- **Dane:** pliki JSON w repo albo localStorage. Żadnych encji Base44, żadnych backend functions, żadnych workflowów Base44.
- **Hosting:** GitHub Pages z gałęzi `main`, katalog główny.
- **Sekrety:** `.env` lokalnie, GitHub Secrets w CI. Zero kluczy w repo i w historii commitów.
- **Wygląd:** wspólny motyw `assets/theme.css` (ciemny, responsywny, dostępny), własne SVG zamiast obrazków, bez zewnętrznych fontów.

- Render lokalny. Żadnych zewnętrznych API graficznych w działaniu narzędzia.
- Szablony muszą używać fontów systemowych albo fontów z `assets/fonts/`, żeby render był powtarzalny.

## Kryteria akceptacji


- [ ] Działa na GitHub Pages pod publicznym linkiem wpisanym w README.
- [ ] Działa na telefonie (360 px) i na desktopie, bez poziomego przewijania.
- [ ] Zero requestów do Base44 i zero zależności od płatnych usług.
- [ ] README: co robi, jak uruchomić lokalnie, jak wdrożyć, link do demo, ograniczenia.
- [ ] `LICENSE` (MIT), `.gitignore`, `BRIEF.md` zaktualizowany o decyzje podjęte w trakcie.
- [ ] Testy logiki w `tests/` z runnerem bez zależności (`node tests/run.js` albo `python tests/run.py`), wszystkie przechodzą.
- [ ] Lighthouse (mobile) min. 90 w każdej kategorii poza PWA, jeśli PWA nie dotyczy.
- [ ] Commit po polsku: `projekt: co zmieniono`, jedna zmiana = jeden commit.
- [ ] Issue z etykietą `orchestrator` zamknięte z linkiem do demo i listą tego, co zostało poza zakresem.

- [ ] 5 szablonów renderuje poprawne PNG o dokładnych wymiarach (sprawdzane skryptem).
- [ ] Batch 20 grafik kończy się w mniej niż 60 s.
- [ ] Render działa na Windowsie według instrukcji w README (ścieżka do Chrome jako parametr).
- [ ] Podgląd w przeglądarce pozwala pobrać PNG bez serwera.

## Poza zakresem

Edycja zdjęć, usuwanie tła, generowanie obrazów modelem AI w runtime, animacje.

## Ryzyka

Zależność od konkretnej wersji Chrome. Rozwiązanie: ścieżka do przeglądarki w konfiguracji, test wymiarów w CI lokalnym, wariant awaryjny przez Puppeteer opisany w README.

---

## Definicja ukończenia

Projekt uznajemy za skończony, gdy wszystkie punkty z „Kryteria akceptacji" są spełnione i sprawdzone, demo działa pod publicznym linkiem, a Issue #1 jest zamknięte z podsumowaniem.
