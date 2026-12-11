#!/usr/bin/env node
/*
 * tests/run.js - testy logiki bez zależności. Uruchomienie: node tests/run.js
 */
'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const lib = require('../assets/lib.js');
const szablony = require('../assets/templates.js');

const KATALOG = path.resolve(__dirname, '..');
let zdane = 0;
const bledy = [];
let grupa = '';

function opis(nazwa) {
  grupa = nazwa;
  console.log('\n' + nazwa);
}

function test(nazwa, funkcja) {
  try {
    funkcja();
    zdane++;
    console.log('  ok   ' + nazwa);
  } catch (blad) {
    bledy.push({ grupa: grupa, nazwa: nazwa, blad: blad.message });
    console.log('  BŁĄD ' + nazwa + ' -> ' + blad.message);
  }
}

function rowna(wartosc, oczekiwana, opisPola) {
  const a = JSON.stringify(wartosc);
  const b = JSON.stringify(oczekiwana);
  if (a !== b) throw new Error((opisPola ? opisPola + ': ' : '') + 'jest ' + a + ', ma być ' + b);
}

function prawda(warunek, opisPola) {
  if (!warunek) throw new Error(opisPola || 'warunek nie spełniony');
}

function zawiera(tekst, fragment) {
  if (String(tekst).indexOf(fragment) === -1) throw new Error('brak fragmentu: ' + fragment);
}

// ---------------------------------------------------------------- lib
opis('Tekst i kolory');

test('escapeHtml neutralizuje tagi', () => {
  rowna(lib.escapeHtml('<b>"x" & \'y\'</b>'), '&lt;b&gt;&quot;x&quot; &amp; &#39;y&#39;&lt;/b&gt;');
});

test('przycien skraca i dokleja wielokropek', () => {
  const wynik = lib.przycien('abcdefghij', 6);
  prawda(wynik.length <= 6, 'długość ' + wynik.length);
  prawda(wynik.endsWith('…'), 'brak wielokropka: ' + wynik);
});

test('normalizujKolor rozpoznaje #abc, #AABBCC i rgb()', () => {
  rowna(lib.normalizujKolor('#abc', '#000'), '#aabbcc');
  rowna(lib.normalizujKolor('#AABBCC', '#000'), '#aabbcc');
  rowna(lib.normalizujKolor('rgb(18, 52, 86)', '#000'), '#123456');
  rowna(lib.normalizujKolor('rgba(18,52,86,0.5)', '#000'), '#123456');
});

test('normalizujKolor odrzuca śmieci i wraca do zapasu', () => {
  rowna(lib.normalizujKolor('czerwony', '#123456'), '#123456');
  rowna(lib.normalizujKolor('', '#123456'), '#123456');
  rowna(lib.normalizujKolor(null, '#123456'), '#123456');
  rowna(lib.normalizujKolor('#12345', '#123456'), '#123456');
});

test('kontrast tekstu i tła w obu motywach >= 4.5', () => {
  ['ciemny', 'jasny'].forEach((motyw) => {
    const dane = lib.normalizujDane({ motyw: motyw });
    const wynik = lib.kontrast(dane.tekst, dane.tlo);
    prawda(wynik >= 4.5, motyw + ': kontrast ' + wynik);
  });
});

test('kontrast przygaszonego tekstu >= 3.5 w obu motywach', () => {
  ['ciemny', 'jasny'].forEach((motyw) => {
    const dane = lib.normalizujDane({ motyw: motyw });
    const wynik = lib.kontrast(dane.przygaszony, dane.tlo);
    prawda(wynik >= 3.5, motyw + ': kontrast ' + wynik);
  });
});

opis('Normalizacja danych');

test('puste dane dostają wartości przykładu', () => {
  const dane = lib.normalizujDane({});
  prawda(dane.tytul.length > 0, 'brak tytułu');
  prawda(dane.autor.length > 0, 'brak autora');
  rowna(dane.motyw, 'ciemny');
});

test('motyw jasny ustawia jasną paletę, własny kolor ma priorytet', () => {
  const jasny = lib.normalizujDane({ motyw: 'jasny' });
  rowna(jasny.tlo, lib.PALETY.jasny.tlo);
  const wlasny = lib.normalizujDane({ motyw: 'jasny', tlo: '#000000' });
  rowna(wlasny.tlo, '#000000');
});

test('tekst jest przycinany do limitów pól', () => {
  const dlugi = 'x'.repeat(400);
  const dane = lib.normalizujDane({ tytul: dlugi, logo: 'ABCDEFG', podtytul: dlugi });
  prawda(dane.tytul.length <= lib.LIMITY.tytul, 'tytuł ' + dane.tytul.length);
  prawda(dane.podtytul.length <= lib.LIMITY.podtytul, 'podtytuł ' + dane.podtytul.length);
  prawda(dane.logo.length <= 4, 'logo ' + dane.logo);
});

test('wzorek przyjmuje tylko znane wartości', () => {
  rowna(lib.normalizujDane({ wzorek: 'kropki' }).wzorek, 'kropki');
  rowna(lib.normalizujDane({ wzorek: 'cokolwiek' }).wzorek, 'siatka');
  rowna(lib.normalizujDane({ pattern: 'none' }).wzorek, 'brak');
});

opis('Nazwy plików');

test('slugify usuwa polskie znaki i znaki specjalne', () => {
  rowna(lib.slugify('Zażółć gęślą jaźń'), 'zazolc-gesla-jazn');
  rowna(lib.slugify('  Strona / OZE: 2026!  '), 'strona-oze-2026');
  rowna(lib.slugify(''), 'grafika');
  rowna(lib.slugify('###'), 'grafika');
});

test('nazwaPliku ma rozszerzenie .png i numer w batchu', () => {
  const dane = lib.normalizujDane({ tytul: 'Kalkulator pompy ciepła' });
  rowna(lib.nazwaPliku('og', dane, 0), 'kalkulator-pompy-ciepla--og.png');
  rowna(lib.nazwaPliku('og', dane, 3), '03-kalkulator-pompy-ciepla--og.png');
  prawda(lib.nazwaPliku('og', dane, 0).indexOf('/') === -1, 'nazwa nie może zawierać separatora katalogu');
});

opis('CSV');

test('wykryjSeparator rozpoznaje średnik, przecinek i tabulator', () => {
  rowna(lib.wykryjSeparator('a;b;c\n1;2;3'), ';');
  rowna(lib.wykryjSeparator('a,b,c\n1,2,3'), ',');
  rowna(lib.wykryjSeparator('a\tb\tc\n1\t2\t3'), '\t');
});

test('parsujCsv czyta cudzysłowy, separatory i nowe linie w polu', () => {
  const tekst = 'tytul;podtytul\n"Oferta, część 1";"Linia 1\nLinia 2"\n"Z cudzysłowem ""w środku""";x';
  const wiersze = lib.parsujCsv(tekst);
  rowna(wiersze.length, 3);
  rowna(wiersze[1][0], 'Oferta, część 1');
  rowna(wiersze[1][1], 'Linia 1\nLinia 2');
  rowna(wiersze[2][0], 'Z cudzysłowem "w środku"');
});

test('parsujCsv radzi sobie z BOM i CRLF', () => {
  const wiersze = lib.parsujCsv('\uFEFFtytul,autor\r\nA,B\r\n');
  rowna(wiersze[0][0], 'tytul');
  rowna(wiersze[1], ['A', 'B']);
});

test('parsujTabele mapuje nagłówki polskie i angielskie', () => {
  const pl = lib.parsujTabele('szablon;tytul;podtytul;autor\nog;Tytuł;Podtytuł;Autor');
  rowna(pl.rekordy[0], { szablon: 'og', tytul: 'Tytuł', podtytul: 'Podtytuł', autor: 'Autor' });
  const en = lib.parsujTabele('template,title,subtitle,accent\nog,Title,Subtitle,#ff0000');
  rowna(en.rekordy[0], { szablon: 'og', tytul: 'Title', podtytul: 'Subtitle', akcent: '#ff0000' });
});

test('parsujTabele pomija puste wiersze i nieznane kolumny', () => {
  const wynik = lib.parsujTabele('tytul;cokolwiek\nA;1\n\n;;\nB;2');
  rowna(wynik.rekordy.length, 2);
  rowna(Object.keys(wynik.rekordy[0]), ['tytul']);
});

opis('Szablony');

test('jest 5 szablonów o wymiarach z briefu', () => {
  const wymiary = szablony.SZABLONY.map((s) => s.id + ':' + s.szer + 'x' + s.wys);
  rowna(wymiary, ['og:1200x630', 'okladka:1280x720', 'kwadrat:1080x1080', 'stories:1080x1920', 'wizytowka:1050x600']);
});

test('wybierz obsługuje wszystkie, pojedynczy i nieznany szablon', () => {
  rowna(szablony.wybierz('wszystkie').length, 5);
  rowna(szablony.wybierz('all').length, 5);
  rowna(szablony.wybierz('og').length, 1);
  rowna(szablony.wybierz('nie-ma').length, 0);
});

test('każdy szablon renderuje się z pustymi danymi', () => {
  szablony.SZABLONY.forEach((szablon) => {
    const wynik = szablony.render(szablon.id, {});
    prawda(wynik.markup.indexOf('grafika') !== -1, szablon.id + ': brak korzenia');
    prawda(wynik.css.length > 100, szablon.id + ': brak CSS');
  });
});

test('render wstawia dane i neutralizuje HTML z danych', () => {
  const wynik = szablony.render('og', { tytul: '<script>alert(1)</script>', podtytul: 'A & B' });
  prawda(wynik.markup.indexOf('<script') === -1, 'surowy tag script w środku');
  zawiera(wynik.markup, '&lt;script&gt;');
  zawiera(wynik.markup, 'A &amp; B');
});

test('render używa kolorów z danych w CSS', () => {
  const wynik = szablony.render('kwadrat', { akcent: '#ff0000', akcent2: '#00ff00', tlo: '#010203' });
  zawiera(wynik.css, '#010203');
  zawiera(wynik.css, '#ff0000');
  zawiera(wynik.markup, 'rgba(255,0,0');
  zawiera(wynik.markup, 'rgba(0,255,0');
});

test('dokument to poprawny HTML z osadzonym CSS', () => {
  const html = szablony.dokument('stories', {});
  prawda(html.startsWith('<!DOCTYPE html>'), 'brak doctype');
  zawiera(html, '<meta charset="utf-8">');
  zawiera(html, '<style>');
  zawiera(html, 'class="grafika"');
});

test('svg eksportuje foreignObject o wymiarach szablonu', () => {
  const svg = szablony.svg('okladka', {});
  zawiera(svg, '<foreignObject');
  zawiera(svg, 'width="1280" height="720"');
  zawiera(svg, 'xmlns="http://www.w3.org/1999/xhtml"');
});

test('rozmiarTytulu maleje z długością tekstu i respektuje minimum', () => {
  const krotki = szablony.rozmiarTytulu('Krótki', 80, 40, 1000, 3);
  const dlugi = szablony.rozmiarTytulu('x'.repeat(200), 80, 40, 1000, 3);
  rowna(krotki, 80);
  prawda(dlugi < krotki, 'długi tytuł nie zmniejszył rozmiaru');
  prawda(dlugi >= 40, 'poniżej minimum: ' + dlugi);
});

opis('ZIP i PNG');

test('crc32 zgadza się ze znaną wartością', () => {
  const dane = new TextEncoder().encode('123456789');
  rowna(lib.crc32(dane), 0xCBF43926);
});

test('zip ma nagłówek, katalog centralny i wpisy', () => {
  const pliki = [
    { name: 'a.png', data: new Uint8Array([1, 2, 3]) },
    { name: 'b.png', data: new Uint8Array([4, 5, 6, 7]) }
  ];
  const zip = lib.zip(pliki);
  rowna(Array.from(zip.slice(0, 4)), [0x50, 0x4B, 0x03, 0x04]);
  const koniec = zip.length - 22;
  rowna(Array.from(zip.slice(koniec, koniec + 4)), [0x50, 0x4B, 0x05, 0x06]);
  rowna(zip[koniec + 10], 2, 'liczba wpisów');
  const tekst = Buffer.from(zip).toString('latin1');
  prawda(tekst.indexOf('a.png') !== -1 && tekst.indexOf('b.png') !== -1, 'brak nazw plików');
});

test('wymiaryPng czyta szerokość i wysokość z nagłówka', () => {
  const bajty = new Uint8Array(30);
  bajty.set([137, 80, 78, 71, 13, 10, 26, 10]);
  const widok = new DataView(bajty.buffer);
  widok.setUint32(16, 1200);
  widok.setUint32(20, 630);
  rowna(lib.wymiaryPng(bajty), { width: 1200, height: 630 });
  rowna(lib.wymiaryPng(new Uint8Array([1, 2, 3])), null);
});

opis('Projekt');

test('w repo nie ma odwołań do Base44 w kodzie produktu', () => {
  const pliki = ['index.html', 'assets/app.js', 'assets/lib.js', 'assets/templates.js', 'assets/app.css', 'assets/theme.css', 'tools/render.js'];
  pliki.forEach((plik) => {
    const tresc = fs.readFileSync(path.join(KATALOG, plik), 'utf8').toLowerCase();
    prawda(tresc.indexOf('base44') === -1, plik + ' zawiera odwołanie do Base44');
    prawda(tresc.indexOf('base44.app') === -1, plik + ' zawiera hosting Base44');
  });
});

test('index.html nie ładuje niczego z zewnątrz', () => {
  const html = fs.readFileSync(path.join(KATALOG, 'index.html'), 'utf8');
  const zewnetrzne = html.match(/(src|href)="https?:\/\/[^"]+"/g) || [];
  const dozwolone = zewnetrzne.filter((adres) => adres.indexOf('github.com/Szkrobol/generator-grafik') === -1);
  rowna(dozwolone, [], 'zewnętrzne zasoby w index.html');
});

test('CLI wypisuje 5 szablonów (--list)', () => {
  const wynik = spawnSync(process.execPath, [path.join(KATALOG, 'tools/render.js'), '--list'], { encoding: 'utf8' });
  rowna(wynik.status, 0, 'kod wyjścia: ' + wynik.stderr);
  const linie = wynik.stdout.split('\n').filter((l) => /^\s{2}\w+\s+\d+×\d+/.test(l));
  rowna(linie.length, 5, 'liczba szablonów');
});

test('CLI renderuje PNG o dokładnych wymiarach', () => {
  const katalog = fs.mkdtempSync(path.join(os.tmpdir(), 'gg-test-'));
  const wynik = spawnSync(process.execPath, [
    path.join(KATALOG, 'tools/render.js'),
    '--template', 'og',
    '--data', path.join(KATALOG, 'data/przyklad.json'),
    '--out', katalog,
    '--quiet'
  ], { encoding: 'utf8', timeout: 120000 });
  try {
    rowna(wynik.status, 0, 'kod wyjścia: ' + wynik.stderr);
    const pliki = fs.readdirSync(katalog).filter((p) => p.endsWith('.png'));
    rowna(pliki.length, 1, 'liczba plików PNG');
    const bufor = fs.readFileSync(path.join(katalog, pliki[0]));
    rowna(lib.wymiaryPng(bufor), { width: 1200, height: 630 });
    prawda(bufor.length > 5000, 'plik PNG podejrzanie mały: ' + bufor.length);
  } finally {
    fs.rmSync(katalog, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------- wynik
console.log('\n' + (bledy.length ? 'BŁĘDY: ' + bledy.length : 'Wszystko przeszło') + ', testów zdanych: ' + zdane);
if (bledy.length) {
  bledy.forEach((b) => console.log(' - [' + b.grupa + '] ' + b.nazwa + ': ' + b.blad));
  process.exit(1);
}
