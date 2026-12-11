/* app.js - interfejs generatora. Zależy tylko od GGLib i GGSzablony. */
(function () {
  'use strict';

  var lib = window.GGLib;
  var szablony = window.GGSzablony;
  var KLUCZ = 'gg-dane-v1';
  var POLE = '[data-pole]';

  var el = {
    formularz: document.getElementById('formularz'),
    podglad: document.getElementById('podglad'),
    ramka: document.getElementById('ramka'),
    podgladTytul: document.getElementById('podglad-tytul'),
    podgladWymiary: document.getElementById('podglad-wymiary'),
    status: document.getElementById('status'),
    galeria: document.getElementById('galeria'),
    csv: document.getElementById('csv'),
    statusBatch: document.getElementById('status-batch'),
    tabelaBatch: document.querySelector('#tabela-batch tbody')
  };

  var stan = {
    szablon: 'og',
    dane: lib.normalizujDane({})
  };

  function ustawStatus(tekst, typ) {
    if (!el.status) return;
    el.status.textContent = tekst;
    el.status.className = 'status' + (typ ? ' ' + typ : '');
  }

  function ustawStatusBatch(tekst, typ) {
    if (!el.statusBatch) return;
    el.statusBatch.textContent = tekst;
    el.statusBatch.className = 'status' + (typ ? ' ' + typ : '');
  }

  // --- formularz ---
  function pobierzDane() {
    var dane = {};
    el.formularz.querySelectorAll(POLE).forEach(function (pole) {
      if (pole.name) dane[pole.name] = pole.value;
    });
    var wybrany = el.formularz.querySelector('input[name="szablon"]:checked');
    stan.szablon = wybrany ? wybrany.value : 'og';
    return lib.normalizujDane(dane);
  }

  function wpiszDane(dane) {
    var znormalizowane = lib.normalizujDane(dane);
    el.formularz.querySelectorAll(POLE).forEach(function (pole) {
      if (!pole.name) return;
      var wartosc = znormalizowane[pole.name];
      if (pole.type === 'color') {
        pole.value = wartosc;
      } else {
        pole.value = wartosc == null ? '' : String(wartosc);
      }
    });
    stan.dane = znormalizowane;
  }

  function zapiszLokalnie() {
    try {
      localStorage.setItem(KLUCZ, JSON.stringify({ szablon: stan.szablon, dane: stan.dane }));
    } catch (e) { /* tryb prywatny albo brak miejsca - ignorujemy */ }
  }

  function wczytajLokalnie() {
    try {
      var zapis = JSON.parse(localStorage.getItem(KLUCZ) || 'null');
      if (zapis && zapis.dane) return zapis;
    } catch (e) { /* ignorujemy */ }
    return null;
  }

  // --- podgląd ---
  function skaluj() {
    var szablon = szablony.szablon(stan.szablon);
    if (!szablon || !el.ramka) return;
    var szerokosc = el.ramka.clientWidth;
    if (!szerokosc) return;
    var skala = Math.min(1, szerokosc / szablon.szer);
    el.podglad.style.width = szablon.szer + 'px';
    el.podglad.style.height = szablon.wys + 'px';
    el.podglad.style.transform = 'scale(' + skala + ')';
    el.ramka.style.height = Math.round(szablon.wys * skala) + 'px';
  }

  function odswiez() {
    var szablon = szablony.szablon(stan.szablon) || szablony.SZABLONY[0];
    el.podgladTytul.textContent = szablon.nazwa;
    el.podgladWymiary.textContent = szablon.szer + '×' + szablon.wys + ' px';
    el.ramka.style.aspectRatio = szablon.szer + ' / ' + szablon.wys;
    el.podglad.srcdoc = szablony.dokument(szablon.id, stan.dane);
    skaluj();
    zapiszLokalnie();
  }

  var krotkiCzas = 0;
  function odswiezPoChwili() {
    clearTimeout(krotkiCzas);
    krotkiCzas = setTimeout(odswiez, 120);
  }

  // --- eksport ---
  function nazwa(rozszerzenie, przyrostek) {
    var baza = lib.nazwaPliku(stan.szablon, stan.dane, 0).replace(/\.png$/, '');
    return baza + (przyrostek || '') + '.' + rozszerzenie;
  }

  function pobierz(blob, nazwaPliku) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = nazwaPliku;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }

  function zaladujObraz(svg) {
    return new Promise(function (res, rej) {
      var img = new Image();
      img.onload = function () { res(img); };
      img.onerror = function () { rej(new Error('Ta przeglądarka nie umie narysować szablonu na canvasie. Użyj przycisku SVG.')); };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    });
  }

  var plotno = document.createElement('canvas');

  function rysujPng(szablonId, dane) {
    var opis = szablony.render(szablonId, dane);
    return zaladujObraz(szablony.svg(szablonId, dane)).then(function (img) {
      plotno.width = opis.szer;
      plotno.height = opis.wys;
      var kontekst = plotno.getContext('2d');
      kontekst.clearRect(0, 0, opis.szer, opis.wys);
      kontekst.drawImage(img, 0, 0, opis.szer, opis.wys);
      return new Promise(function (res, rej) {
        plotno.toBlob(function (blob) {
          if (!blob) { rej(new Error('Canvas nie zwrócił PNG.')); return; }
          res({ blob: blob, szer: opis.szer, wys: opis.wys });
        }, 'image/png');
      });
    });
  }

  function eksportujPng() {
    ustawStatus('Renderuję PNG…');
    rysujPng(stan.szablon, stan.dane).then(function (wynik) {
      pobierz(wynik.blob, nazwa('png'));
      ustawStatus('Zapisano PNG ' + wynik.szer + '×' + wynik.wys + '.', 'ok');
    }).catch(function (blad) {
      ustawStatus(blad.message, 'err');
    });
  }

  function eksportujSvg() {
    var svg = szablony.svg(stan.szablon, stan.dane);
    pobierz(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }), nazwa('svg'));
    ustawStatus('Zapisano SVG (wektor, ten sam układ).', 'ok');
  }

  function eksportujPack() {
    ustawStatus('Renderuję 5 szablonów…');
    var lista = szablony.SZABLONY;
    var pliki = [];
    var i = 0;
    function nastepny() {
      if (i >= lista.length) {
        var zip = lib.zip(pliki);
        pobierz(new Blob([zip], { type: 'application/zip' }), 'pack-' + lib.slugify(stan.dane.tytul, 40) + '.zip');
        ustawStatus('Zapisano ZIP z 5 grafikami.', 'ok');
        return Promise.resolve();
      }
      var szablon = lista[i++];
      return rysujPng(szablon.id, stan.dane).then(function (wynik) {
        return wynik.blob.arrayBuffer().then(function (bufor) {
          pliki.push({ name: lib.nazwaPliku(szablon.id, stan.dane, 0), data: new Uint8Array(bufor) });
          ustawStatus('Renderuję ' + i + '/' + lista.length + '…');
          return nastepny();
        });
      });
    }
    nastepny().catch(function (blad) {
      ustawStatus(blad.message, 'err');
    });
  }

  // --- galeria ---
  function zbudujGalerie() {
    if (!el.galeria) return;
    el.galeria.textContent = '';
    szablony.SZABLONY.forEach(function (szablon) {
      var kafel = document.createElement('article');
      kafel.className = 'kafel';

      var ramka = document.createElement('div');
      ramka.className = 'kafel-ramka';
      ramka.style.aspectRatio = szablon.szer + ' / ' + szablon.wys;

      var iframe = document.createElement('iframe');
      iframe.title = 'Podgląd szablonu ' + szablon.nazwa;
      iframe.setAttribute('sandbox', '');
      iframe.setAttribute('loading', 'lazy');
      iframe.width = String(szablon.szer);
      iframe.height = String(szablon.wys);
      iframe.srcdoc = szablony.dokument(szablon.id, stan.dane);
      ramka.appendChild(iframe);

      var naglowek = document.createElement('h3');
      naglowek.textContent = szablon.nazwa;

      var opis = document.createElement('p');
      opis.textContent = szablon.opis;

      var meta = document.createElement('div');
      meta.className = 'meta';
      var kod = document.createElement('code');
      kod.textContent = szablon.szer + '×' + szablon.wys;
      var przycisk = document.createElement('button');
      przycisk.type = 'button';
      przycisk.className = 'btn';
      przycisk.textContent = 'Edytuj';
      przycisk.addEventListener('click', function () {
        stan.szablon = szablon.id;
        var radio = el.formularz.querySelector('input[name="szablon"][value="' + szablon.id + '"]');
        if (radio) radio.checked = true;
        pokazPanel('podglad');
        odswiez();
        document.getElementById('tab-podglad').focus();
      });
      meta.appendChild(kod);
      meta.appendChild(przycisk);

      kafel.appendChild(ramka);
      kafel.appendChild(naglowek);
      kafel.appendChild(opis);
      kafel.appendChild(meta);
      el.galeria.appendChild(kafel);

      var dopasuj = function () {
        var szerokosc = ramka.clientWidth;
        if (!szerokosc) return;
        var skala = szerokosc / szablon.szer;
        iframe.style.width = szablon.szer + 'px';
        iframe.style.height = szablon.wys + 'px';
        iframe.style.transform = 'scale(' + skala + ')';
      };
      if (window.ResizeObserver) new ResizeObserver(dopasuj).observe(ramka);
      dopasuj();
    });
  }

  function odswiezGalerie() {
    if (!el.galeria) return;
    var iframes = el.galeria.querySelectorAll('iframe');
    szablony.SZABLONY.forEach(function (szablon, indeks) {
      if (iframes[indeks]) iframes[indeks].srcdoc = szablony.dokument(szablon.id, stan.dane);
    });
  }

  // --- zakładki ---
  function pokazPanel(nazwa) {
    document.querySelectorAll('.tab').forEach(function (tab) {
      var aktywny = tab.dataset.panel === nazwa;
      tab.setAttribute('aria-selected', aktywny ? 'true' : 'false');
      tab.tabIndex = aktywny ? 0 : -1;
    });
    document.querySelectorAll('.panel').forEach(function (panel) {
      panel.hidden = panel.id !== 'panel-' + nazwa;
    });
    if (nazwa === 'galeria') odswiezGalerie();
    if (nazwa === 'podglad') skaluj();
  }

  document.querySelectorAll('.tab').forEach(function (tab) {
    tab.addEventListener('click', function () { pokazPanel(tab.dataset.panel); });
    tab.addEventListener('keydown', function (zdarzenie) {
      var kierunek = zdarzenie.key === 'ArrowRight' ? 1 : zdarzenie.key === 'ArrowLeft' ? -1 : 0;
      if (!kierunek) return;
      zdarzenie.preventDefault();
      var zakladki = Array.prototype.slice.call(document.querySelectorAll('.tab'));
      var indeks = zakladki.indexOf(tab);
      var cel = zakladki[(indeks + kierunek + zakladki.length) % zakladki.length];
      cel.focus();
      pokazPanel(cel.dataset.panel);
    });
  });

  // --- batch CSV ---
  function planBatch(tekst) {
    var tabela = lib.parsujTabele(tekst);
    var plan = [];
    tabela.rekordy.forEach(function (rekord, indeks) {
      var lista = szablony.wybierz(rekord.szablon || 'wszystkie');
      if (!lista.length) lista = szablony.SZABLONY.slice();
      lista.forEach(function (szablon) {
        plan.push({
          szablon: szablon.id,
          dane: lib.normalizujDane(rekord),
          plik: lib.nazwaPliku(szablon.id, lib.normalizujDane(rekord), indeks + 1)
        });
      });
    });
    return { tabela: tabela, plan: plan };
  }

  function pokazTabele(wynik) {
    if (!el.tabelaBatch) return;
    el.tabelaBatch.textContent = '';
    var rekordy = wynik.tabela.rekordy.slice(0, 8);
    rekordy.forEach(function (rekord, indeks) {
      var wiersz = document.createElement('tr');
      var komorki = [
        String(indeks + 1),
        rekord.szablon || 'wszystkie',
        rekord.tytul || rekord.autor || '(bez tytułu)',
        String(szablony.wybierz(rekord.szablon || 'wszystkie').length)
      ];
      komorki.forEach(function (tresc, kolumna) {
        var td = document.createElement('td');
        td.textContent = tresc;
        if (kolumna === 2 && !rekord.tytul) td.className = 'pusty';
        wiersz.appendChild(td);
      });
      el.tabelaBatch.appendChild(wiersz);
    });
    if (wynik.tabela.rekordy.length > rekordy.length) {
      var wiecej = document.createElement('tr');
      var td = document.createElement('td');
      td.colSpan = 4;
      td.className = 'pusty';
      td.textContent = '…i jeszcze ' + (wynik.tabela.rekordy.length - rekordy.length) + ' wierszy.';
      wiecej.appendChild(td);
      el.tabelaBatch.appendChild(wiecej);
    }
  }

  function odswiezBatch() {
    var tekst = el.csv ? el.csv.value : '';
    if (!tekst.trim()) {
      ustawStatusBatch('Wklej dane albo wczytaj plik.');
      if (el.tabelaBatch) el.tabelaBatch.textContent = '';
      return { tabela: { rekordy: [] }, plan: [] };
    }
    var wynik = planBatch(tekst);
    pokazTabele(wynik);
    if (!wynik.plan.length) {
      ustawStatusBatch('Nie widzę wierszy z danymi. Pierwszy wiersz musi mieć nagłówki.', 'err');
    } else {
      ustawStatusBatch('Do wygenerowania: ' + wynik.plan.length + ' grafik z ' + wynik.tabela.rekordy.length + ' wierszy.');
    }
    return wynik;
  }

  function eksportujZip() {
    var wynik = odswiezBatch();
    if (!wynik.plan.length) {
      ustawStatusBatch('Brak danych do renderu.', 'err');
      return;
    }
    var pliki = [];
    var i = 0;
    var start = Date.now();
    function nastepny() {
      if (i >= wynik.plan.length) {
        var zip = lib.zip(pliki);
        pobierz(new Blob([zip], { type: 'application/zip' }), lib.nazwaArchiwum(pliki.length));
        ustawStatusBatch('Zapisano ZIP: ' + pliki.length + ' grafik w ' + ((Date.now() - start) / 1000).toFixed(1) + ' s.', 'ok');
        return Promise.resolve();
      }
      var zadanie = wynik.plan[i++];
      return rysujPng(zadanie.szablon, zadanie.dane).then(function (rezultat) {
        return rezultat.blob.arrayBuffer().then(function (bufor) {
          pliki.push({ name: zadanie.plik, data: new Uint8Array(bufor) });
          ustawStatusBatch('Renderuję ' + i + '/' + wynik.plan.length + '…');
          return nastepny();
        });
      });
    }
    nastepny().catch(function (blad) {
      ustawStatusBatch('Nie udało się wyrenderować: ' + blad.message, 'err');
    });
  }

  // --- wiązanie zdarzeń ---
  function inicjalizuj() {
    var zapis = wczytajLokalnie();
    wpiszDane(zapis ? zapis.dane : {});
    if (zapis && szablony.szablon(zapis.szablon)) {
      stan.szablon = zapis.szablon;
      var radio = el.formularz.querySelector('input[name="szablon"][value="' + zapis.szablon + '"]');
      if (radio) radio.checked = true;
    }

    el.formularz.addEventListener('input', function () {
      stan.dane = pobierzDane();
      odswiezPoChwili();
    });
    el.formularz.addEventListener('change', function (zdarzenie) {
      if (zdarzenie.target && zdarzenie.target.name === 'szablon') {
        stan.dane = pobierzDane();
        odswiez();
      }
    });
    el.formularz.addEventListener('submit', function (z) { z.preventDefault(); });

    document.getElementById('reset').addEventListener('click', function () {
      wpiszDane({});
      odswiez();
      ustawStatus('Przywrócono dane przykładu.', 'ok');
    });

    document.getElementById('pobierz-png').addEventListener('click', eksportujPng);
    document.getElementById('pobierz-svg').addEventListener('click', eksportujSvg);
    document.getElementById('pobierz-pack').addEventListener('click', eksportujPack);

    var plikJson = document.getElementById('plik-json');
    plikJson.addEventListener('change', function () {
      var plik = plikJson.files && plikJson.files[0];
      if (!plik) return;
      var czytnik = new FileReader();
      czytnik.onload = function () {
        try {
          var dane = JSON.parse(String(czytnik.result));
          if (Array.isArray(dane)) dane = dane[0] || {};
          wpiszDane(dane);
          odswiez();
          ustawStatus('Wczytano JSON: ' + plik.name, 'ok');
        } catch (e) {
          ustawStatus('To nie jest poprawny JSON.', 'err');
        }
      };
      czytnik.readAsText(plik);
    });

    document.getElementById('kopiuj-json').addEventListener('click', function () {
      var tekst = JSON.stringify(stan.dane, null, 2);
      var gotowe = function () { ustawStatus('JSON skopiowany do schowka.', 'ok'); };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(tekst).then(gotowe, function () {
          ustawStatus('Schowek zablokowany. JSON jest w konsoli.', 'err');
          console.log(tekst);
        });
      } else {
        ustawStatus('Schowek niedostępny. JSON jest w konsoli.', 'err');
        console.log(tekst);
      }
    });

    if (el.csv) {
      el.csv.addEventListener('input', function () { odswiezBatch(); });
      document.getElementById('pobierz-zip').addEventListener('click', eksportujZip);
      document.getElementById('wczytaj-przyklad').addEventListener('click', function () {
        fetch('data/przyklad.csv').then(function (odp) { return odp.text(); }).then(function (tekst) {
          el.csv.value = tekst.trim();
          odswiezBatch();
        }).catch(function () {
          ustawStatusBatch('Nie udało się wczytać przykładu. Otwórz stronę przez serwer HTTP, nie z pliku.', 'err');
        });
      });
      var plikCsv = document.getElementById('plik-csv');
      plikCsv.addEventListener('change', function () {
        var plik = plikCsv.files && plikCsv.files[0];
        if (!plik) return;
        var czytnik = new FileReader();
        czytnik.onload = function () {
          el.csv.value = String(czytnik.result).trim();
          odswiezBatch();
          ustawStatusBatch('Wczytano ' + plik.name + '.');
        };
        czytnik.readAsText(plik);
      });
    }

    if (window.ResizeObserver) new ResizeObserver(skaluj).observe(el.ramka);
    window.addEventListener('resize', skaluj);

    odswiez();
    zbudujGalerie();

    // zaczep dla testów przeglądarkowych
    window.GGApp = {
      eksportPng: function (szablonId, dane) {
        return rysujPng(szablonId || stan.szablon, dane || stan.dane);
      },
      dane: function () { return stan.dane; },
      ustawDane: function (dane) { wpiszDane(dane); odswiez(); },
      planBatch: planBatch,
      panel: pokazPanel
    };
    document.documentElement.dataset.gotowe = '1';
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', inicjalizuj);
  else inicjalizuj();
})();
