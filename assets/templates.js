/*
 * templates.js - 5 szablonów grafik. Każdy zwraca markup (XHTML-valid) i CSS.
 * Jedno źródło prawdy dla CLI (Chrome) i dla podglądu w przeglądarce.
 */
(function (root, factory) {
  var lib = typeof module === 'object' && module.exports ? require('./lib.js') : root.GGLib;
  var api = factory(lib);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.GGSzablony = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (lib) {
  'use strict';

  var esc = lib.escapeHtml;

  function rgba(hex, alfa) {
    var rgb = lib.parsujHex(hex) || { r: 79, g: 140, b: 255 };
    return 'rgba(' + rgb.r + ',' + rgb.g + ',' + rgb.b + ',' + alfa + ')';
  }

  // Dobiera stopień pisma tak, żeby tytuł zmieścił się w zadanej liczbie linii.
  // 0.66 = ostrożny średni stosunek szerokości znaku do stopnia pisma (system-ui bold).
  function rozmiarTytulu(tekst, start, min, szerokosc, linie) {
    var dl = String(tekst == null ? '' : tekst).length;
    if (!dl) return start;
    var pojemnosc = (szerokosc / (0.66 * start)) * linie;
    if (dl <= pojemnosc) return start;
    var skala = pojemnosc / dl;
    return Math.max(min, Math.round(start * skala));
  }

  function bazaCss(dane, szer, wys) {
    return [
      '*,*::before,*::after{box-sizing:border-box}',
      'html,body{margin:0;padding:0;width:100%;height:100%;background:' + dane.tlo + '}',
      'body{font-family:var(--font);color:' + dane.tekst + ';-webkit-font-smoothing:antialiased;text-rendering:geometricPrecision;overflow:hidden}',
      '.grafika{position:relative;width:' + szer + 'px;height:' + wys + 'px;overflow:hidden;background:' + dane.tlo + ';color:' + dane.tekst + ';display:flex;flex-direction:column;font-family:var(--font)}',
      ':root{--font:system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif;--mono:ui-monospace,SFMono-Regular,Menlo,Consolas,"Liberation Mono",monospace}',
      '.warstwy{position:absolute;inset:0;pointer-events:none}',
      '.wzor{position:absolute;inset:0;opacity:1}',
      '.poswiata{position:absolute;inset:-10%}',
      '.tresc{position:relative;display:flex;flex-direction:column;flex:1;min-height:0}',
      '.logo{display:inline-flex;align-items:center;justify-content:center;font-weight:800;letter-spacing:-.02em;color:' + dane.tlo + ';background:linear-gradient(135deg,' + dane.akcent + ',' + dane.akcent2 + ');border-radius:18px}',
      '.nadtytul{font-family:var(--mono);text-transform:uppercase;letter-spacing:.22em;color:' + dane.przygaszony + '}',
      'h1{margin:0;font-weight:800;letter-spacing:-.035em;line-height:1.06;text-wrap:balance;overflow-wrap:break-word}',
      '.podtytul{margin:0;color:' + dane.przygaszony + ';line-height:1.35;text-wrap:pretty}',
      '.stopka{font-family:var(--mono);letter-spacing:.06em;color:' + dane.przygaszony + '}',
      '.odznaka{font-family:var(--mono);text-transform:uppercase;letter-spacing:.14em;border:1px solid ' + rgba(dane.przygaszony, 0.42) + ';border-radius:999px;color:' + dane.tekst + '}',
      '.kreska{background:linear-gradient(90deg,' + dane.akcent + ',' + dane.akcent2 + ');border-radius:999px}'
    ].join('\n');
  }

  function warstwy(dane) {
    var wzor = '';
    if (dane.wzorek === 'siatka') {
      wzor = 'background-image:linear-gradient(to right,' + rgba(dane.tekst, 0.055) + ' 1px,transparent 1px),linear-gradient(to bottom,' + rgba(dane.tekst, 0.055) + ' 1px,transparent 1px);background-size:64px 64px';
    } else if (dane.wzorek === 'kropki') {
      wzor = 'background-image:radial-gradient(' + rgba(dane.tekst, 0.14) + ' 1.5px,transparent 1.6px);background-size:34px 34px';
    }
    var poswiata = 'background:radial-gradient(60% 70% at 8% 0%,' + rgba(dane.akcent, 0.30) + ',transparent 62%),radial-gradient(55% 60% at 100% 100%,' + rgba(dane.akcent2, 0.20) + ',transparent 60%)';
    return '<div class="warstwy"><div class="wzor" style="' + wzor + '"></div><div class="poswiata" style="' + poswiata + '"></div></div>';
  }

  function logoBox(dane, rozmiar, promien) {
    return '<div class="logo" style="width:' + rozmiar + 'px;height:' + rozmiar + 'px;font-size:' + Math.round(rozmiar * 0.42) + 'px;border-radius:' + promien + 'px">' + esc(dane.logo) + '</div>';
  }

  // 1. OG image 1200x630
  var og = {
    id: 'og',
    nazwa: 'OG image',
    opis: 'Podgląd linku: 1200×630, tytuł, podtytuł, adres i znak.',
    szer: 1200,
    wys: 630,
    css: function (d) {
      var rozmiar = rozmiarTytulu(d.tytul, 84, 40, 1000, 3);
      return bazaCss(d, 1200, 630) + '\n' + [
        '.tresc{padding:56px 64px 52px}',
        '.gora{display:flex;align-items:center;justify-content:space-between;gap:24px}',
        '.srodek{display:flex;flex-direction:column;justify-content:center;gap:22px;flex:1;padding:24px 0}',
        '.og-tytul{font-size:' + rozmiar + 'px;max-width:1000px;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}',
        '.og-podtytul{font-size:28px;max-width:840px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}',
        '.dol{display:flex;align-items:center;justify-content:space-between;gap:20px;font-size:22px}',
        '.dol .odznaka{font-size:18px;padding:8px 18px}'
      ].join('\n');
    },
    markup: function (d) {
      return '<div class="grafika">' + warstwy(d) +
        '<div class="tresc">' +
        '<div class="gora">' + logoBox(d, 60, 16) +
        '<div class="nadtytul" style="font-size:19px">' + esc(d.nadtytul) + '</div>' +
        '</div>' +
        '<div class="srodek">' +
        '<h1 class="og-tytul">' + esc(d.tytul) + '</h1>' +
        '<p class="podtytul og-podtytul">' + esc(d.podtytul) + '</p>' +
        '</div>' +
        '<div class="dol">' +
        '<span class="stopka">' + esc(d.stopka) + '</span>' +
        '<span class="odznaka">' + esc(d.odznaka) + '</span>' +
        '</div>' +
        '</div></div>';
    }
  };

  // 2. Okładka 1280x720
  var okladka = {
    id: 'okladka',
    nazwa: 'Okładka',
    opis: '1280×720, mocny tytuł, autor i rola, pionowy akcent.',
    szer: 1280,
    wys: 720,
    css: function (d) {
      var rozmiar = rozmiarTytulu(d.tytul, 92, 42, 1000, 3);
      return bazaCss(d, 1280, 720) + '\n' + [
        '.tresc{padding:76px 88px 68px;flex-direction:row;gap:56px}',
        '.belka{width:10px;border-radius:999px;background:linear-gradient(180deg,' + d.akcent + ',' + d.akcent2 + ');flex:none}',
        '.kolumna{display:flex;flex-direction:column;flex:1;min-width:0}',
        '.nadtytul{font-size:20px;margin-bottom:28px}',
        '.okl-tytul{font-size:' + rozmiar + 'px;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}',
        '.okl-podtytul{font-size:30px;margin-top:26px;max-width:820px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}',
        '.dol{margin-top:auto;display:flex;align-items:flex-end;justify-content:space-between;gap:24px;padding-top:32px}',
        '.autor{display:flex;flex-direction:column;gap:6px}',
        '.autor strong{font-size:26px;font-weight:700;letter-spacing:-.01em}',
        '.autor span{font-family:var(--mono);font-size:17px;color:' + d.przygaszony + ';letter-spacing:.08em}',
        '.prawy{display:flex;align-items:center;gap:18px}'
      ].join('\n');
    },
    markup: function (d) {
      return '<div class="grafika">' + warstwy(d) +
        '<div class="tresc">' +
        '<div class="belka"></div>' +
        '<div class="kolumna">' +
        '<div class="nadtytul">' + esc(d.nadtytul) + '</div>' +
        '<h1 class="okl-tytul">' + esc(d.tytul) + '</h1>' +
        '<p class="podtytul okl-podtytul">' + esc(d.podtytul) + '</p>' +
        '<div class="dol">' +
        '<div class="autor"><strong>' + esc(d.autor) + '</strong><span>' + esc(d.rola) + '</span></div>' +
        '<div class="prawy"><span class="stopka" style="font-size:18px">' + esc(d.strona) + '</span>' + logoBox(d, 62, 16) + '</div>' +
        '</div>' +
        '</div>' +
        '</div></div>';
    }
  };

  // 3. Kwadrat 1080x1080
  var kwadrat = {
    id: 'kwadrat',
    nazwa: 'Kwadrat social',
    opis: '1080×1080 na Instagram i LinkedIn, wyśrodkowany układ.',
    szer: 1080,
    wys: 1080,
    css: function (d) {
      var rozmiar = rozmiarTytulu(d.tytul, 86, 38, 900, 3);
      return bazaCss(d, 1080, 1080) + '\n' + [
        '.tresc{padding:84px 88px;align-items:center;justify-content:center;text-align:center;gap:0}',
        '.gora{position:absolute;top:72px;left:0;right:0;display:flex;justify-content:center}',
        '.nadtytul{font-size:18px}',
        '.srodek{display:flex;flex-direction:column;align-items:center;gap:26px}',
        '.kw-tytul{font-size:' + rozmiar + 'px;max-width:900px;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}',
        '.kreska{width:120px;height:8px}',
        '.kw-podtytul{font-size:27px;max-width:720px;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}',
        '.dol{position:absolute;bottom:72px;left:0;right:0;display:flex;flex-direction:column;align-items:center;gap:18px}',
        '.dol .stopka{font-size:18px}'
      ].join('\n');
    },
    markup: function (d) {
      return '<div class="grafika">' + warstwy(d) +
        '<div class="tresc">' +
        '<div class="gora"><div class="nadtytul">' + esc(d.nadtytul) + '</div></div>' +
        '<div class="srodek">' +
        logoBox(d, 84, 22) +
        '<h1 class="kw-tytul">' + esc(d.tytul) + '</h1>' +
        '<div class="kreska"></div>' +
        '<p class="podtytul kw-podtytul">' + esc(d.podtytul) + '</p>' +
        '</div>' +
        '<div class="dol"><span class="stopka">' + esc(d.stopka) + '</span><span class="odznaka" style="font-size:16px;padding:7px 16px">' + esc(d.odznaka) + '</span></div>' +
        '</div></div>';
    }
  };

  // 4. Stories 1080x1920
  var stories = {
    id: 'stories',
    nazwa: 'Stories',
    opis: '1080×1920 pionowo, strefy bezpieczne, wezwanie na dole.',
    szer: 1080,
    wys: 1920,
    css: function (d) {
      var rozmiar = rozmiarTytulu(d.tytul, 104, 40, 860, 5);
      return bazaCss(d, 1080, 1920) + '\n' + [
        '.tresc{padding:150px 96px 170px}',
        '.gora{display:flex;align-items:center;gap:20px}',
        '.nadtytul{font-size:20px}',
        '.srodek{display:flex;flex-direction:column;justify-content:center;flex:1;gap:30px;padding:40px 0}',
        '.st-tytul{font-size:' + rozmiar + 'px;display:-webkit-box;-webkit-line-clamp:5;-webkit-box-orient:vertical;overflow:hidden}',
        '.kreska{width:96px;height:10px}',
        '.st-podtytul{font-size:32px;max-width:800px;display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;overflow:hidden}',
        '.dol{display:flex;flex-direction:column;gap:26px}',
        '.cta{display:inline-flex;align-items:center;gap:16px;align-self:flex-start;padding:22px 38px;border-radius:999px;background:linear-gradient(135deg,' + d.akcent + ',' + d.akcent2 + ');color:' + d.tlo + ';font-weight:700;font-size:26px;letter-spacing:-.01em}',
        '.cta svg{width:26px;height:26px}',
        '.dol .stopka{font-size:20px}'
      ].join('\n');
    },
    markup: function (d) {
      var strzalka = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
      return '<div class="grafika">' + warstwy(d) +
        '<div class="tresc">' +
        '<div class="gora">' + logoBox(d, 64, 18) + '<div class="nadtytul">' + esc(d.nadtytul) + '</div></div>' +
        '<div class="srodek">' +
        '<h1 class="st-tytul">' + esc(d.tytul) + '</h1>' +
        '<div class="kreska"></div>' +
        '<p class="podtytul st-podtytul">' + esc(d.podtytul) + '</p>' +
        '</div>' +
        '<div class="dol">' +
        '<div class="cta">' + esc(d.strona) + strzalka + '</div>' +
        '<span class="stopka">' + esc(d.stopka) + '</span>' +
        '</div>' +
        '</div></div>';
    }
  };

  // 5. Wizytówka 1050x600
  var wizytowka = {
    id: 'wizytowka',
    nazwa: 'Wizytówka',
    opis: '1050×600 do stopki maila i profilu: dane kontaktowe.',
    szer: 1050,
    wys: 600,
    css: function (d) {
      var rozmiar = rozmiarTytulu(d.autor, 58, 30, 560, 2);
      return bazaCss(d, 1050, 600) + '\n' + [
        '.tresc{padding:60px 64px;flex-direction:row;gap:44px;align-items:stretch}',
        '.lewa{display:flex;flex-direction:column;flex:1;min-width:0}',
        '.wiz-nazwa{font-size:' + rozmiar + 'px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}',
        '.wiz-rola{font-family:var(--mono);font-size:17px;letter-spacing:.14em;text-transform:uppercase;color:' + d.przygaszony + ';margin-top:12px}',
        '.wiz-kreska{width:72px;height:6px;margin:20px 0 18px}',
        '.wiz-opis{font-size:21px;max-width:470px;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}',
        '.kontakt{margin-top:auto;display:flex;flex-direction:column;gap:10px;font-family:var(--mono);font-size:19px;color:' + d.tekst + '}',
        '.kontakt span{display:flex;align-items:center;gap:12px}',
        '.kontakt b{color:' + d.przygaszony + ';font-weight:400;min-width:74px;font-size:15px;letter-spacing:.12em;text-transform:uppercase}',
        '.prawa{width:300px;flex:none;display:flex;flex-direction:column;align-items:flex-end;justify-content:space-between}',
        '.prawa .kreska{width:8px;height:100%;align-self:flex-end}',
        '.prawa .stopka{font-size:17px;text-align:right}',
        '.znak{display:flex;flex-direction:column;align-items:flex-end;gap:16px}'
      ].join('\n');
    },
    markup: function (d) {
      var kontakt = '';
      if (d.email) kontakt += '<span><b>mail</b>' + esc(d.email) + '</span>';
      if (d.telefon) kontakt += '<span><b>tel</b>' + esc(d.telefon) + '</span>';
      kontakt += '<span><b>www</b>' + esc(d.strona) + '</span>';
      return '<div class="grafika">' + warstwy(d) +
        '<div class="tresc">' +
        '<div class="lewa">' +
        '<div class="nadtytul" style="font-size:17px">' + esc(d.nadtytul) + '</div>' +
        '<h1 class="wiz-nazwa" style="margin-top:18px">' + esc(d.autor) + '</h1>' +
        '<div class="wiz-rola">' + esc(d.rola) + '</div>' +
        '<div class="kreska wiz-kreska"></div>' +
        '<p class="podtytul wiz-opis">' + esc(d.podtytul) + '</p>' +
        '<div class="kontakt">' + kontakt + '</div>' +
        '</div>' +
        '<div class="prawa">' +
        '<div class="znak">' + logoBox(d, 78, 20) + '<span class="odznaka" style="font-size:14px;padding:6px 14px">' + esc(d.odznaka) + '</span></div>' +
        '<div class="kreska"></div>' +
        '<span class="stopka">' + esc(d.stopka) + '</span>' +
        '</div>' +
        '</div></div>';
    }
  };

  var SZABLONY = [og, okladka, kwadrat, stories, wizytowka];

  function szablon(id) {
    var klucz = String(id || '').trim().toLowerCase();
    for (var i = 0; i < SZABLONY.length; i++) if (SZABLONY[i].id === klucz) return SZABLONY[i];
    return null;
  }

  function wybierz(id) {
    var klucz = String(id || '').trim().toLowerCase();
    if (klucz === 'wszystkie' || klucz === 'all' || klucz === '') return SZABLONY.slice();
    var jeden = szablon(klucz);
    return jeden ? [jeden] : [];
  }

  function render(szablonId, daneWejsciowe) {
    var sz = szablon(szablonId);
    if (!sz) throw new Error('Nieznany szablon: ' + szablonId);
    var dane = lib.normalizujDane(daneWejsciowe);
    return {
      id: sz.id,
      nazwa: sz.nazwa,
      szer: sz.szer,
      wys: sz.wys,
      css: sz.css(dane),
      markup: sz.markup(dane),
      dane: dane
    };
  }

  // Pełny dokument HTML - do renderu w Chrome i do podglądu w iframe.
  function dokument(szablonId, daneWejsciowe) {
    var r = render(szablonId, daneWejsciowe);
    return '<!DOCTYPE html>\n<html lang="pl">\n<head>\n<meta charset="utf-8">\n' +
      '<title>' + esc(r.dane.tytul) + ' · ' + esc(r.nazwa) + '</title>\n' +
      '<style>\n' + r.css + '\n</style>\n</head>\n<body>\n' + r.markup + '\n</body>\n</html>';
  }

  // Fragment SVG z foreignObject - eksport PNG bez serwera.
  function svg(szablonId, daneWejsciowe) {
    var r = render(szablonId, daneWejsciowe);
    return '<svg xmlns="http://www.w3.org/2000/svg" width="' + r.szer + '" height="' + r.wys + '" viewBox="0 0 ' + r.szer + ' ' + r.wys + '">' +
      '<foreignObject x="0" y="0" width="' + r.szer + '" height="' + r.wys + '">' +
      '<div xmlns="http://www.w3.org/1999/xhtml" style="width:' + r.szer + 'px;height:' + r.wys + 'px">' +
      '<style>' + r.css + '</style>' + r.markup +
      '</div></foreignObject></svg>';
  }

  return {
    SZABLONY: SZABLONY,
    szablon: szablon,
    wybierz: wybierz,
    render: render,
    dokument: dokument,
    svg: svg,
    rozmiarTytulu: rozmiarTytulu
  };
});
