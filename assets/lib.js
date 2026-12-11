/*
 * lib.js - czysta logika generatora grafik.
 * Bez zależności, bez DOM. Działa w przeglądarce (window.GGLib) i w Node (require).
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.GGLib = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var LIMITY = {
    tytul: 90,
    podtytul: 160,
    nadtytul: 60,
    stopka: 90,
    autor: 60,
    rola: 60,
    email: 70,
    telefon: 30,
    strona: 70,
    logo: 4,
    odznaka: 24
  };

  var PALETY = {
    ciemny: {
      tlo: '#0b0f14',
      tekst: '#e6edf3',
      przygaszony: '#94a3b8',
      akcent: '#4f8cff',
      akcent2: '#7ee787'
    },
    jasny: {
      tlo: '#f7f9fc',
      tekst: '#101821',
      przygaszony: '#5b6b7c',
      akcent: '#2563eb',
      akcent2: '#0f9d58'
    }
  };

  var DOMYSLNE = {
    tytul: 'Generator grafik',
    podtytul: 'Szablony HTML, render lokalny, komplet grafik jednym poleceniem.',
    nadtytul: 'projekt · 2026',
    stopka: 'szkrobol.github.io/generator-grafik',
    autor: 'Tymoteusz Szkrobol',
    rola: 'projekty internetowe',
    email: 'kontakt@example.com',
    telefon: '',
    strona: 'szkrobol.github.io',
    logo: 'TS',
    odznaka: 'MIT',
    wzorek: 'siatka',
    motyw: 'ciemny'
  };

  var WZORKI = ['siatka', 'kropki', 'brak'];

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function przycien(value, max) {
    var tekst = String(value == null ? '' : value).replace(/\s+/g, ' ').trim();
    if (!max) return tekst;
    if (tekst.length <= max) return tekst;
    return tekst.slice(0, max - 1).replace(/[\s,.;:-]+$/, '') + '…';
  }

  function parsujHex(wartosc) {
    if (typeof wartosc !== 'string') return null;
    var v = wartosc.trim().toLowerCase();
    if (/^#[0-9a-f]{3}$/.test(v)) {
      return { r: parseInt(v[1] + v[1], 16), g: parseInt(v[2] + v[2], 16), b: parseInt(v[3] + v[3], 16) };
    }
    if (/^#[0-9a-f]{6}$/.test(v)) {
      return { r: parseInt(v.slice(1, 3), 16), g: parseInt(v.slice(3, 5), 16), b: parseInt(v.slice(5, 7), 16) };
    }
    var rgb = v.match(/^rgba?\(\s*(\d{1,3})\s*[, ]\s*(\d{1,3})\s*[, ]\s*(\d{1,3})\s*(?:[,/]\s*[\d.]+\s*)?\)$/);
    if (rgb) {
      var r = Math.min(255, parseInt(rgb[1], 10));
      var g = Math.min(255, parseInt(rgb[2], 10));
      var b = Math.min(255, parseInt(rgb[3], 10));
      return { r: r, g: g, b: b };
    }
    return null;
  }

  function doHex(kolor) {
    if (!kolor) return null;
    function h(n) { return ('0' + n.toString(16)).slice(-2); }
    return '#' + h(kolor.r) + h(kolor.g) + h(kolor.b);
  }

  function normalizujKolor(wartosc, zapas) {
    var rgb = parsujHex(wartosc);
    if (!rgb) return zapas;
    return doHex(rgb);
  }

  function kanal(v) {
    var s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  }

  function luminancja(kolor) {
    var rgb = parsujHex(kolor);
    if (!rgb) return 0;
    return 0.2126 * kanal(rgb.r) + 0.7152 * kanal(rgb.g) + 0.0722 * kanal(rgb.b);
  }

  function kontrast(kolorA, kolorB) {
    var a = luminancja(kolorA);
    var b = luminancja(kolorB);
    var jasny = Math.max(a, b);
    var ciemny = Math.min(a, b);
    return Math.round(((jasny + 0.05) / (ciemny + 0.05)) * 100) / 100;
  }

  function normalizujMotyw(wartosc) {
    var v = String(wartosc || '').trim().toLowerCase();
    if (v === 'jasny' || v === 'light') return 'jasny';
    return 'ciemny';
  }

  function normalizujWzorek(wartosc) {
    var v = String(wartosc || '').trim().toLowerCase();
    if (v === 'kropki' || v === 'dots') return 'kropki';
    if (v === 'brak' || v === 'none' || v === '') return 'brak';
    return 'siatka';
  }

  function normalizujDane(wejscie) {
    var src = wejscie && typeof wejscie === 'object' ? wejscie : {};
    var motyw = normalizujMotyw(src.motyw || src.theme);
    var paleta = PALETY[motyw];
    var dane = {
      motyw: motyw,
      wzorek: normalizujWzorek(src.wzorek || src.pattern)
    };
    Object.keys(LIMITY).forEach(function (klucz) {
      var zapas = DOMYSLNE[klucz] || '';
      var wartosc = src[klucz];
      if (wartosc == null || String(wartosc).trim() === '') wartosc = zapas;
      dane[klucz] = przycien(wartosc, LIMITY[klucz]);
    });
    dane.tlo = normalizujKolor(src.tlo || src.bg, paleta.tlo);
    dane.tekst = normalizujKolor(src.tekst || src.text, paleta.tekst);
    dane.przygaszony = normalizujKolor(src.przygaszony || src.muted, paleta.przygaszony);
    dane.akcent = normalizujKolor(src.akcent || src.accent, paleta.akcent);
    dane.akcent2 = normalizujKolor(src.akcent2 || src.accent2, paleta.akcent2);
    return dane;
  }

  // Polskie znaki -> ascii, reszta -> '-'.
  var MAPA = {
    ą: 'a', ć: 'c', ę: 'e', ł: 'l', ń: 'n', ó: 'o', ś: 's', ź: 'z', ż: 'z',
    Ą: 'a', Ć: 'c', Ę: 'e', Ł: 'l', Ń: 'n', Ó: 'o', Ś: 's', Ź: 'z', Ż: 'z',
    ß: 'ss', æ: 'ae', ø: 'o', å: 'a', ä: 'a', ö: 'o', ü: 'u'
  };

  function slugify(tekst, max) {
    var limit = max || 60;
    var v = String(tekst == null ? '' : tekst);
    v = v.replace(/[ąćęłńóśźżĄĆĘŁŃÓŚŹŻßæøåäöü]/g, function (z) { return MAPA[z] || z; });
    v = v.normalize ? v.normalize('NFD').replace(/[\u0300-\u036f]/g, '') : v;
    v = v.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    if (v.length > limit) v = v.slice(0, limit).replace(/-+$/, '');
    return v || 'grafika';
  }

  function wykryjSeparator(tekst) {
    var pierwszy = String(tekst || '').split(/\r?\n/)[0] || '';
    var przecinki = (pierwszy.match(/,/g) || []).length;
    var sredniki = (pierwszy.match(/;/g) || []).length;
    var taby = (pierwszy.match(/\t/g) || []).length;
    if (taby > przecinki && taby > sredniki) return '\t';
    if (sredniki > przecinki) return ';';
    return ',';
  }

  function parsujCsv(tekst, separator) {
    var src = String(tekst == null ? '' : tekst).replace(/^\uFEFF/, '');
    var sep = separator || wykryjSeparator(src);
    var wiersze = [];
    var pole = '';
    var wiersz = [];
    var wCudzyslowie = false;
    for (var i = 0; i < src.length; i++) {
      var znak = src[i];
      if (wCudzyslowie) {
        if (znak === '"') {
          if (src[i + 1] === '"') { pole += '"'; i++; }
          else wCudzyslowie = false;
        } else pole += znak;
        continue;
      }
      if (znak === '"') { wCudzyslowie = true; continue; }
      if (znak === sep) { wiersz.push(pole); pole = ''; continue; }
      if (znak === '\n') { wiersz.push(pole); wiersze.push(wiersz); wiersz = []; pole = ''; continue; }
      if (znak === '\r') continue;
      pole += znak;
    }
    if (pole !== '' || wiersz.length) { wiersz.push(pole); wiersze.push(wiersz); }
    return wiersze
      .map(function (w) { return w.map(function (p) { return p.trim(); }); })
      .filter(function (w) { return w.some(function (p) { return p !== ''; }); });
  }

  var NAGLOWKI = {
    szablon: 'szablon', template: 'szablon',
    tytul: 'tytul', title: 'tytul',
    podtytul: 'podtytul', subtitle: 'podtytul',
    nadtytul: 'nadtytul', eyebrow: 'nadtytul', kategoria: 'nadtytul',
    stopka: 'stopka', footer: 'stopka', url: 'stopka',
    autor: 'autor', author: 'autor',
    rola: 'rola', role: 'rola',
    email: 'email', mail: 'email',
    telefon: 'telefon', phone: 'telefon', tel: 'telefon',
    strona: 'strona', site: 'strona', www: 'strona',
    logo: 'logo',
    odznaka: 'odznaka', badge: 'odznaka',
    akcent: 'akcent', accent: 'akcent',
    akcent2: 'akcent2',
    tlo: 'tlo', bg: 'tlo', background: 'tlo',
    tekst: 'tekst', text: 'tekst',
    przygaszony: 'przygaszony', muted: 'przygaszony',
    wzorek: 'wzorek', pattern: 'wzorek',
    motyw: 'motyw', theme: 'motyw'
  };

  function mapujNaglowek(nazwa) {
    var klucz = String(nazwa || '').trim().toLowerCase()
      .replace(/[ąćęłńóśźż]/g, function (z) { return MAPA[z] || z; })
      .replace(/[^a-z0-9]/g, '');
    return NAGLOWKI[klucz] || null;
  }

  function parsujTabele(tekst, separator) {
    var wiersze = parsujCsv(tekst, separator);
    if (!wiersze.length) return { kolumny: [], rekordy: [] };
    var naglowki = wiersze[0].map(mapujNaglowek);
    var rekordy = [];
    for (var i = 1; i < wiersze.length; i++) {
      var rekord = {};
      var pusty = true;
      for (var j = 0; j < wiersze[i].length; j++) {
        var kolumna = naglowki[j];
        if (!kolumna) continue;
        var wartosc = wiersze[i][j];
        if (wartosc !== '') { rekord[kolumna] = wartosc; pusty = false; }
      }
      if (!pusty) rekordy.push(rekord);
    }
    return { kolumny: naglowki.filter(Boolean), rekordy: rekordy };
  }

  function nazwaPliku(szablonId, dane, indeks) {
    var baza = slugify(dane.tytul || dane.autor || 'grafika', 48);
    var prefiks = indeks ? ('0' + indeks).slice(-2) + '-' : '';
    return prefiks + baza + '--' + slugify(szablonId, 20) + '.png';
  }

  // ---- ZIP (metoda 0, bez kompresji) ----
  var TABELA_CRC = (function () {
    var tabela = new Uint32Array(256);
    for (var n = 0; n < 256; n++) {
      var c = n;
      for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
      tabela[n] = c >>> 0;
    }
    return tabela;
  })();

  function crc32(dane) {
    var bajty = dane instanceof Uint8Array ? dane : new Uint8Array(dane);
    var crc = 0xFFFFFFFF;
    for (var i = 0; i < bajty.length; i++) crc = TABELA_CRC[(crc ^ bajty[i]) & 0xFF] ^ (crc >>> 8);
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }

  function zapisU16(out, wartosc) { out.push(wartosc & 0xFF, (wartosc >>> 8) & 0xFF); }
  function zapisU32(out, wartosc) {
    out.push(wartosc & 0xFF, (wartosc >>> 8) & 0xFF, (wartosc >>> 16) & 0xFF, (wartosc >>> 24) & 0xFF);
  }

  function zip(pliki) {
    var lokalne = [];
    var centralne = [];
    var offset = 0;
    var czas = 0;
    var data = 0x21; // 1980-01-01, powtarzalny wynik
    (pliki || []).forEach(function (plik) {
      var nazwa = new TextEncoder().encode(String(plik.name || 'plik'));
      var dane = plik.data instanceof Uint8Array ? plik.data : new Uint8Array(plik.data || []);
      var crc = crc32(dane);
      var naglowek = [];
      zapisU32(naglowek, 0x04034B50);
      zapisU16(naglowek, 20);
      zapisU16(naglowek, 0x0800);
      zapisU16(naglowek, 0);
      zapisU16(naglowek, czas);
      zapisU16(naglowek, data);
      zapisU32(naglowek, crc);
      zapisU32(naglowek, dane.length);
      zapisU32(naglowek, dane.length);
      zapisU16(naglowek, nazwa.length);
      zapisU16(naglowek, 0);
      lokalne.push(new Uint8Array(naglowek), nazwa, dane);

      var wpis = [];
      zapisU32(wpis, 0x02014B50);
      zapisU16(wpis, 20);
      zapisU16(wpis, 20);
      zapisU16(wpis, 0x0800);
      zapisU16(wpis, 0);
      zapisU16(wpis, czas);
      zapisU16(wpis, data);
      zapisU32(wpis, crc);
      zapisU32(wpis, dane.length);
      zapisU32(wpis, dane.length);
      zapisU16(wpis, nazwa.length);
      zapisU16(wpis, 0);
      zapisU16(wpis, 0);
      zapisU16(wpis, 0);
      zapisU16(wpis, 0);
      zapisU32(wpis, 0);
      zapisU32(wpis, offset);
      centralne.push(new Uint8Array(wpis), nazwa);

      offset += 30 + nazwa.length + dane.length;
    });

    var rozmiarCentralny = centralne.reduce(function (s, a) { return s + a.length; }, 0);
    var koniec = [];
    zapisU32(koniec, 0x06054B50);
    zapisU16(koniec, 0);
    zapisU16(koniec, 0);
    zapisU16(koniec, (pliki || []).length);
    zapisU16(koniec, (pliki || []).length);
    zapisU32(koniec, rozmiarCentralny);
    zapisU32(koniec, offset);
    zapisU16(koniec, 0);

    var czesci = lokalne.concat(centralne, [new Uint8Array(koniec)]);
    var suma = czesci.reduce(function (s, a) { return s + a.length; }, 0);
    var wynik = new Uint8Array(suma);
    var pozycja = 0;
    czesci.forEach(function (czesc) { wynik.set(czesc, pozycja); pozycja += czesc.length; });
    return wynik;
  }

  function wymiaryPng(bajty) {
    var dane = bajty instanceof Uint8Array ? bajty : new Uint8Array(bajty);
    if (dane.length < 24) return null;
    var podpis = [137, 80, 78, 71, 13, 10, 26, 10];
    for (var i = 0; i < 8; i++) if (dane[i] !== podpis[i]) return null;
    var widok = new DataView(dane.buffer, dane.byteOffset, dane.byteLength);
    return { width: widok.getUint32(16), height: widok.getUint32(20) };
  }

  function nazwaArchiwum(ile) {
    return 'grafiki-' + (ile || 0) + '-szt.zip';
  }

  return {
    LIMITY: LIMITY,
    PALETY: PALETY,
    DOMYSLNE: DOMYSLNE,
    WZORKI: WZORKI,
    escapeHtml: escapeHtml,
    przycien: przycien,
    normalizujKolor: normalizujKolor,
    parsujHex: parsujHex,
    luminancja: luminancja,
    kontrast: kontrast,
    normalizujDane: normalizujDane,
    normalizujMotyw: normalizujMotyw,
    normalizujWzorek: normalizujWzorek,
    slugify: slugify,
    wykryjSeparator: wykryjSeparator,
    parsujCsv: parsujCsv,
    parsujTabele: parsujTabele,
    mapujNaglowek: mapujNaglowek,
    nazwaPliku: nazwaPliku,
    crc32: crc32,
    zip: zip,
    wymiaryPng: wymiaryPng,
    nazwaArchiwum: nazwaArchiwum
  };
});
