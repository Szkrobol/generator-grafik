#!/usr/bin/env node
/*
 * render.js - renderer grafik z szablonów HTML.
 * Zero zależności npm: Chrome headless + CDP (wbudowany WebSocket w Node 22+).
 * Wariant awaryjny --engine=shot: osobne uruchomienie Chrome na każdy plik.
 */
'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');

const lib = require('../assets/lib.js');
const szablony = require('../assets/templates.js');

const KATALOG = path.resolve(__dirname, '..');

function pomoc() {
  console.log(`Generator grafik - renderer CLI

Użycie:
  node tools/render.js --template og --data data/przyklad.json --out grafiki/
  node tools/render.js --template wszystkie --data data/przyklad.json --out grafiki/
  node tools/render.js --csv data/przyklad.csv --out grafiki/
  node tools/render.js --list

Opcje:
  -t, --template <id>   og | okladka | kwadrat | stories | wizytowka | wszystkie (domyślnie wszystkie)
  -d, --data <plik>     dane w JSON (obiekt albo tablica obiektów)
      --csv <plik>      dane z CSV (nagłówki PL lub EN), jeden wiersz = jeden zestaw grafik
  -o, --out <katalog>   katalog wyjściowy (domyślnie grafiki)
      --chrome <ścieżka>  ścieżka do Chrome/Chromium (Windows: "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe")
      --engine <cdp|shot>  cdp = jedna instancja Chrome (szybko), shot = proces na plik (domyślnie cdp)
      --scale <1-3>     skala pikseli (domyślnie 1, czyli dokładne wymiary szablonu)
      --keep-html       zapisz pliki HTML obok PNG (do debugowania)
      --quiet           tylko podsumowanie
  -l, --list            lista szablonów i wymiarów
  -h, --help            ta pomoc

Zmienna środowiskowa CHROME_PATH działa jak --chrome.
Kod wyjścia: 0 = wszystko wyrenderowane, 1 = błąd lub brak szablonu.`);
}

function parsujArgumenty(argv) {
  const opcje = {
    template: 'wszystkie',
    data: null,
    csv: null,
    out: 'grafiki',
    chrome: process.env.CHROME_PATH || null,
    engine: 'cdp',
    scale: 1,
    keepHtml: false,
    quiet: false,
    list: false,
    help: false
  };
  const aliasy = { '-t': 'template', '--template': 'template', '-d': 'data', '--data': 'data', '--csv': 'csv', '-o': 'out', '--out': 'out', '--chrome': 'chrome', '--engine': 'engine', '--scale': 'scale' };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '-h' || arg === '--help') { opcje.help = true; continue; }
    if (arg === '-l' || arg === '--list') { opcje.list = true; continue; }
    if (arg === '--keep-html') { opcje.keepHtml = true; continue; }
    if (arg === '--quiet') { opcje.quiet = true; continue; }
    const nazwa = aliasy[arg];
    if (!nazwa) throw new Error('Nieznana opcja: ' + arg);
    const wartosc = argv[++i];
    if (wartosc === undefined) throw new Error('Brak wartości dla ' + arg);
    if (nazwa === 'scale') opcje.scale = Math.min(3, Math.max(1, Number(wartosc) || 1));
    else opcje[nazwa] = wartosc;
  }
  return opcje;
}

function znajdzChrome(podana) {
  if (podana) {
    if (!fs.existsSync(podana)) throw new Error('Nie znaleziono Chrome pod ścieżką: ' + podana);
    return podana;
  }
  const kandydaci = [];
  if (process.platform === 'win32') {
    const bazy = [process.env['PROGRAMFILES'], process.env['PROGRAMFILES(X86)'], process.env['LOCALAPPDATA']];
    for (const baza of bazy) {
      if (!baza) continue;
      kandydaci.push(path.join(baza, 'Google', 'Chrome', 'Application', 'chrome.exe'));
      kandydaci.push(path.join(baza, 'Microsoft', 'Edge', 'Application', 'msedge.exe'));
    }
  } else if (process.platform === 'darwin') {
    kandydaci.push('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome');
    kandydaci.push('/Applications/Chromium.app/Contents/MacOS/Chromium');
  } else {
    kandydaci.push('/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/snap/bin/chromium');
  }
  for (const sciezka of kandydaci) {
    if (sciezka && fs.existsSync(sciezka)) return sciezka;
  }
  for (const nazwa of ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'msedge']) {
    const wynik = require('node:child_process').spawnSync(process.platform === 'win32' ? 'where' : 'which', [nazwa], { encoding: 'utf8' });
    if (wynik.status === 0 && wynik.stdout.trim()) return wynik.stdout.trim().split(/\r?\n/)[0];
  }
  throw new Error('Nie znaleziono Chrome. Podaj ścieżkę: --chrome "C:\\...\\chrome.exe" albo ustaw CHROME_PATH.');
}

function wczytajJson(sciezka) {
  const tekst = fs.readFileSync(sciezka, 'utf8');
  const dane = JSON.parse(tekst);
  if (Array.isArray(dane)) return dane.map((element) => ({ dane: element, szablon: element && element.szablon }));
  return [{ dane: dane, szablon: dane && dane.szablon }];
}

function wczytajCsv(sciezka) {
  const tekst = fs.readFileSync(sciezka, 'utf8');
  const tabela = lib.parsujTabele(tekst);
  if (!tabela.rekordy.length) throw new Error('CSV nie ma żadnych wierszy z danymi (pierwszy wiersz to nagłówki).');
  return tabela.rekordy.map((rekord) => ({ dane: rekord, szablon: rekord.szablon }));
}

function zbudujZadania(opcje) {
  const zrodla = [];
  if (opcje.csv) zrodla.push(...wczytajCsv(path.resolve(opcje.csv)));
  if (opcje.data) zrodla.push(...wczytajJson(path.resolve(opcje.data)));
  if (!zrodla.length) zrodla.push({ dane: {}, szablon: null });

  const zadania = [];
  zrodla.forEach((zrodlo, indeksZrodla) => {
    const wybor = opcje.template && opcje.template !== 'wszystkie' ? opcje.template : zrodlo.szablon || opcje.template;
    const lista = szablony.wybierz(wybor);
    if (!lista.length) throw new Error('Nieznany szablon: ' + wybor + '. Dostępne: ' + szablony.SZABLONY.map((s) => s.id).join(', '));
    const wieleZrodel = zrodla.length > 1;
    lista.forEach((szablon) => {
      const dane = lib.normalizujDane(zrodlo.dane);
      zadania.push({
        szablon: szablon.id,
        szer: szablon.szer,
        wys: szablon.wys,
        dane: dane,
        nazwa: wieleZrodel ? lib.nazwaPliku(szablon.id, dane, indeksZrodla + 1) : lib.nazwaPliku(szablon.id, dane, 0)
      });
    });
  });

  const widziane = new Set();
  zadania.forEach((zadanie, i) => {
    let nazwa = zadanie.nazwa;
    let licznik = 2;
    while (widziane.has(nazwa)) {
      nazwa = zadanie.nazwa.replace(/\.png$/, '-' + licznik + '.png');
      licznik++;
    }
    widziane.add(nazwa);
    zadanie.plik = nazwa;
  });
  return zadania;
}

function zapiszHtml(zadanie, katalogHtml) {
  const plik = path.join(katalogHtml, zadanie.plik.replace(/\.png$/, '.html'));
  fs.writeFileSync(plik, szablony.dokument(zadanie.szablon, zadanie.dane), 'utf8');
  return plik;
}

function urlPliku(sciezka) {
  return 'file://' + sciezka.split(path.sep).join('/').replace(/^\/?/, (m) => (m ? '/' : '/'));
}

async function czekajNa(callback, limitMs) {
  const start = Date.now();
  while (Date.now() - start < limitMs) {
    const wynik = await callback();
    if (wynik) return wynik;
    await new Promise((r) => setTimeout(r, 50));
  }
  return null;
}

async function renderCdp(chrome, zadania, katalogHtml, katalogOut, opcje) {
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'gg-chrome-'));
  const argumenty = [
    '--headless=new',
    '--disable-gpu',
    '--hide-scrollbars',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-extensions',
    '--disable-background-networking',
    '--force-device-scale-factor=1',
    '--remote-debugging-port=0',
    '--user-data-dir=' + profil,
    'about:blank'
  ];
  if (process.platform === 'linux') argumenty.unshift('--no-sandbox');
  const proces = spawn(chrome, argumenty, { stdio: 'ignore' });
  let zakonczony = false;
  proces.on('exit', () => { zakonczony = true; });

  const sprzataj = () => {
    try { proces.kill('SIGKILL'); } catch (e) { /* ignoruj */ }
    try { fs.rmSync(profil, { recursive: true, force: true }); } catch (e) { /* ignoruj */ }
  };

  try {
    const plikPortu = path.join(profil, 'DevToolsActivePort');
    const port = await czekajNa(async () => {
      if (zakonczony) throw new Error('Chrome zakończył pracę przed startem. Sprawdź --chrome.');
      if (!fs.existsSync(plikPortu)) return null;
      const tresc = fs.readFileSync(plikPortu, 'utf8').split('\n')[0].trim();
      return tresc || null;
    }, 20000);
    if (!port) throw new Error('Chrome nie wystawił portu debugowania w 20 s.');

    const cel = await czekajNa(async () => {
      try {
        const lista = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
        return lista.find((t) => t.type === 'page') || null;
      } catch (e) { return null; }
    }, 10000);
    if (!cel) throw new Error('Nie udało się podłączyć do Chrome (brak celu typu page).');

    const ws = new WebSocket(cel.webSocketDebuggerUrl);
    await new Promise((res, rej) => {
      ws.onopen = res;
      ws.onerror = () => rej(new Error('Błąd WebSocket CDP'));
    });

    let licznik = 0;
    const oczekujace = new Map();
    let przyZaladowaniu = null;
    ws.onmessage = (zdarzenie) => {
      const wiadomosc = JSON.parse(zdarzenie.data);
      if (wiadomosc.id && oczekujace.has(wiadomosc.id)) {
        const { res, rej } = oczekujace.get(wiadomosc.id);
        oczekujace.delete(wiadomosc.id);
        if (wiadomosc.error) rej(new Error(wiadomosc.error.message + ' (' + wiadomosc.error.code + ')'));
        else res(wiadomosc.result);
        return;
      }
      if (wiadomosc.method === 'Page.loadEventFired' && przyZaladowaniu) {
        const cb = przyZaladowaniu;
        przyZaladowaniu = null;
        cb();
      }
    };
    const wyslij = (method, params) => new Promise((res, rej) => {
      const id = ++licznik;
      oczekujace.set(id, { res, rej });
      ws.send(JSON.stringify({ id, method, params: params || {} }));
    });

    await wyslij('Page.enable');
    await wyslij('Runtime.enable');

    let numer = 0;
    for (const zadanie of zadania) {
      numer++;
      const skala = opcje.scale || 1;
      await wyslij('Emulation.setDeviceMetricsOverride', {
        width: zadanie.szer,
        height: zadanie.wys,
        deviceScaleFactor: skala,
        mobile: false
      });
      const zaladowano = new Promise((res) => { przyZaladowaniu = res; });
      await wyslij('Page.navigate', { url: urlPliku(zapiszHtml(zadanie, katalogHtml)) });
      await Promise.race([zaladowano, new Promise((r) => setTimeout(r, 5000))]);
      const zrzut = await wyslij('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
      const bufor = Buffer.from(zrzut.data, 'base64');
      const docelowy = path.join(katalogOut, zadanie.plik);
      fs.writeFileSync(docelowy, bufor);
      const wymiary = lib.wymiaryPng(bufor);
      zadanie.wynik = wymiary;
      if (!opcje.quiet) {
        const ok = wymiary && wymiary.width === zadanie.szer * skala && wymiary.height === zadanie.wys * skala;
        console.log(`[${numer}/${zadania.length}] ${zadanie.plik}  ${wymiary ? wymiary.width + '×' + wymiary.height : '?'}  ${ok ? 'ok' : 'UWAGA: wymiary inne niż szablon'}`);
      }
    }
    ws.close();
    return true;
  } finally {
    sprzataj();
  }
}

function renderShot(chrome, zadania, katalogHtml, katalogOut, opcje) {
  const skala = opcje.scale || 1;
  let numer = 0;
  for (const zadanie of zadania) {
    numer++;
    const html = zapiszHtml(zadanie, katalogHtml);
    const cel = path.join(katalogOut, zadanie.plik);
    const argumenty = [
      '--headless=new',
      '--disable-gpu',
      '--hide-scrollbars',
      '--no-first-run',
      '--no-default-browser-check',
      '--force-device-scale-factor=' + skala,
      '--window-size=' + zadanie.szer + ',' + zadanie.wys,
      '--screenshot=' + cel,
      urlPliku(html)
    ];
    if (process.platform === 'linux') argumenty.unshift('--no-sandbox');
    const wynik = require('node:child_process').spawnSync(chrome, argumenty, { stdio: 'ignore', timeout: 60000 });
    if (wynik.error) throw new Error('Nie udało się uruchomić Chrome: ' + wynik.error.message);
    const bufor = fs.existsSync(cel) ? fs.readFileSync(cel) : null;
    if (!bufor) throw new Error('Chrome nie zapisał pliku ' + cel);
    const wymiary = lib.wymiaryPng(bufor);
    zadanie.wynik = wymiary;
    if (!opcje.quiet) {
      const ok = wymiary && wymiary.width === zadanie.szer * skala && wymiary.height === zadanie.wys * skala;
      console.log(`[${numer}/${zadania.length}] ${zadanie.plik}  ${wymiary ? wymiary.width + '×' + wymiary.height : '?'}  ${ok ? 'ok' : 'UWAGA: wymiary inne niż szablon'}`);
    }
  }
}

async function main() {
  let opcje;
  try {
    opcje = parsujArgumenty(process.argv.slice(2));
  } catch (blad) {
    console.error('Błąd: ' + blad.message);
    pomoc();
    process.exit(1);
  }

  if (opcje.help) { pomoc(); return; }

  if (opcje.list) {
    console.log('Szablony:');
    for (const szablon of szablony.SZABLONY) {
      console.log(`  ${szablon.id.padEnd(11)} ${String(szablon.szer).padStart(4)}×${String(szablon.wys).padEnd(4)}  ${szablon.nazwa} - ${szablon.opis}`);
    }
    return;
  }

  const zadania = zbudujZadania(opcje);
  const katalogOut = path.resolve(opcje.out);
  fs.mkdirSync(katalogOut, { recursive: true });
  const katalogHtml = opcje.keepHtml ? path.join(katalogOut, 'html') : fs.mkdtempSync(path.join(os.tmpdir(), 'gg-html-'));
  fs.mkdirSync(katalogHtml, { recursive: true });

  const chrome = znajdzChrome(opcje.chrome);
  const start = Date.now();

  try {
    if (opcje.engine === 'shot') renderShot(chrome, zadania, katalogHtml, katalogOut, opcje);
    else await renderCdp(chrome, zadania, katalogHtml, katalogOut, opcje);
  } catch (blad) {
    if (opcje.engine !== 'shot') {
      console.error('Renderer CDP nie zadziałał (' + blad.message + '). Próbuję wariantu awaryjnego --engine=shot.');
      renderShot(chrome, zadania, katalogHtml, katalogOut, opcje);
    } else {
      console.error('Błąd renderu: ' + blad.message);
      process.exit(1);
    }
  } finally {
    if (!opcje.keepHtml) {
      try { fs.rmSync(katalogHtml, { recursive: true, force: true }); } catch (e) { /* ignoruj */ }
    }
  }

  const czas = ((Date.now() - start) / 1000).toFixed(1);
  const zle = zadania.filter((z) => !z.wynik);
  console.log(`\nGotowe: ${zadania.length - zle.length}/${zadania.length} plików w ${czas} s -> ${katalogOut}`);
  if (zle.length) {
    console.error('Brakuje: ' + zle.map((z) => z.plik).join(', '));
    process.exit(1);
  }
}

main().catch((blad) => {
  console.error('Błąd: ' + (blad && blad.message ? blad.message : blad));
  process.exit(1);
});
