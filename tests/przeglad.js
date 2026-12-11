#!/usr/bin/env node
/*
 * tests/przeglad.js - testy w prawdziwej przeglądarce (Chrome headless, bez zależności npm).
 * Uruchomienie: node tests/przeglad.js
 * Sterowanie przez CDP (wbudowany WebSocket w Node 22+), wynik czytamy z window.__WYNIK__.
 */
'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');

const KATALOG = path.resolve(__dirname, '..');
const STRONA = 'file://' + path.join(KATALOG, 'tests/przeglad.html').split(path.sep).join('/');

function znajdzChrome() {
  const podana = process.env.CHROME_PATH;
  if (podana && fs.existsSync(podana)) return podana;
  const kandydaci = process.platform === 'win32'
    ? [
        path.join(process.env['PROGRAMFILES'] || '', 'Google/Chrome/Application/chrome.exe'),
        path.join(process.env['PROGRAMFILES(X86)'] || '', 'Google/Chrome/Application/chrome.exe'),
        path.join(process.env['LOCALAPPDATA'] || '', 'Google/Chrome/Application/chrome.exe')
      ]
    : process.platform === 'darwin'
      ? ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome']
      : ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser'];
  for (const kandydat of kandydaci) if (kandydat && fs.existsSync(kandydat)) return kandydat;
  for (const nazwa of ['google-chrome', 'chromium', 'chromium-browser', 'chrome']) {
    const wynik = require('node:child_process').spawnSync(process.platform === 'win32' ? 'where' : 'which', [nazwa], { encoding: 'utf8' });
    if (wynik.status === 0 && wynik.stdout.trim()) return wynik.stdout.trim().split(/\r?\n/)[0];
  }
  return null;
}

function czekajNa(callback, limitMs) {
  const start = Date.now();
  return new Promise((res) => {
    (function sprawdzaj() {
      const wynik = callback();
      if (wynik) return res(wynik);
      if (Date.now() - start > limitMs) return res(null);
      setTimeout(sprawdzaj, 100);
    })();
  });
}

async function przebieg(chrome, szerokosc, tryb) {
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'gg-test-'));
  const argumenty = [
    '--headless=new',
    '--disable-gpu',
    '--hide-scrollbars',
    '--no-first-run',
    '--no-default-browser-check',
    '--allow-file-access-from-files',
    '--force-device-scale-factor=1',
    '--window-size=' + szerokosc + ',900',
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
    const port = await czekajNa(() => {
      if (zakonczony) throw new Error('Chrome zakończył pracę przed startem.');
      if (!fs.existsSync(plikPortu)) return null;
      return fs.readFileSync(plikPortu, 'utf8').split('\n')[0].trim() || null;
    }, 20000);
    if (!port) throw new Error('Chrome nie wystawił portu debugowania.');

    const wybrany = await czekajNaAsync(async () => {
      try {
        const lista = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
        return lista.find((t) => t.type === 'page') || null;
      } catch (e) { return null; }
    }, 10000);
    if (!wybrany) throw new Error('Brak celu typu page w Chrome.');

    const ws = new WebSocket(wybrany.webSocketDebuggerUrl);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error('Błąd WebSocket CDP')); });

    let licznik = 0;
    const oczekujace = new Map();
    ws.onmessage = (zdarzenie) => {
      const wiadomosc = JSON.parse(zdarzenie.data);
      if (wiadomosc.id && oczekujace.has(wiadomosc.id)) {
        const { res, rej } = oczekujace.get(wiadomosc.id);
        oczekujace.delete(wiadomosc.id);
        if (wiadomosc.error) rej(new Error(wiadomosc.error.message));
        else res(wiadomosc.result);
      }
    };
    const wyslij = (method, params) => new Promise((res, rej) => {
      const id = ++licznik;
      oczekujace.set(id, { res, rej });
      ws.send(JSON.stringify({ id, method, params: params || {} }));
    });

    await wyslij('Page.enable');
    await wyslij('Page.navigate', { url: STRONA + '?szer=' + szerokosc + '&tryb=' + tryb });

    const raport = await czekajNaAsync(async () => {
      const wynik = await wyslij('Runtime.evaluate', {
        expression: 'window.__WYNIK__ ? JSON.stringify(window.__WYNIK__) : ""',
        returnByValue: true
      });
      const tekst = wynik && wynik.result && wynik.result.value;
      return tekst ? JSON.parse(tekst) : null;
    }, 120000);

    ws.close();
    if (!raport) throw new Error('Strona testowa nie zakończyła pracy w 120 s.');
    return raport;
  } finally {
    sprzataj();
  }
}

async function czekajNaAsync(callback, limitMs) {
  const start = Date.now();
  while (Date.now() - start < limitMs) {
    const wynik = await callback();
    if (wynik) return wynik;
    await new Promise((r) => setTimeout(r, 150));
  }
  return null;
}

async function main() {
  const chrome = znajdzChrome();
  if (!chrome) {
    console.error('Nie znaleziono Chrome. Ustaw CHROME_PATH.');
    process.exit(1);
  }
  console.log('Chrome: ' + chrome);

  const przebiegi = [
    { szer: 360, tryb: 'uklad', opis: 'telefon 360 px' },
    { szer: 1280, tryb: 'pelny', opis: 'desktop 1280 px' }
  ];

  let bledy = 0;
  let zdane = 0;

  for (const opcja of przebiegi) {
    console.log('\n' + opcja.opis);
    let raport;
    try {
      raport = await przebieg(chrome, opcja.szer, opcja.tryb);
    } catch (blad) {
      console.error('  BŁĄD ' + blad.message);
      bledy++;
      continue;
    }
    raport.wyniki.forEach((pozycja) => {
      if (pozycja.ok) zdane++;
      else bledy++;
      console.log('  ' + (pozycja.ok ? 'ok  ' : 'BŁĄD') + ' ' + pozycja.nazwa + (pozycja.info ? '  [' + pozycja.info + ']' : ''));
    });
  }

  console.log('\n' + (bledy ? 'BŁĘDY: ' + bledy : 'Wszystko przeszło') + ', sprawdzeń zdanych: ' + zdane);
  if (bledy) process.exit(1);
}

main().catch((blad) => {
  console.error('Błąd: ' + blad.message);
  process.exit(1);
});
