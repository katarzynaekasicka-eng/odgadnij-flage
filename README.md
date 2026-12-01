# Odgadnij Flagę / Guess the Flag — PL / EN

Neonowy quiz 195 flag świata z wyborem **Polski / English**, działający offline. Trzy życia, 20 sekund na pytanie, 3 punkty za poprawną odpowiedź i jedna zamiana flagi. Zachowane są dzienne wyzwanie, serie, udostępnianie wyniku i ranking lokalny. Odpowiedzi zawierają wyłącznie nazwy państw.

## Uruchomienie strony

GitHub Pages: gałąź `main`, katalog `/(root)`. Wszystkie źródła i grafiki są lokalne. Pierwsze otwarcie strony wymaga pobrania plików; po instalacji service workera oba języki działają offline. APK zawiera je od początku.

Nie przenoś samego modułowego `index.html` bez plików JS/CSS. Do uruchomienia gry na innym hostingu lub bez serwera użyj **samowystarczalnego ZIP-a z najnowszego wydania**: https://github.com/katarzynaekasicka-eng/odgadnij-flage/releases . Po rozpakowaniu wystarczy otworzyć znajdujący się w nim `index.html`.

Lokalnie: `python -m http.server 3000`, następnie `http://localhost:3000`.

## Język i dane

Pierwszy start wybiera polski dla głównego języka urządzenia `pl`, a angielski dla pozostałych. Wybór użytkownika zapisuje się pod `flag-language`. Przełączniki są dostępne również w quizie i oknach dialogowych. Przełączenie zmienia tylko tekst — nie tworzy pytania, nie tasuje odpowiedzi i nie modyfikuje licznika.

Dotychczasowe klucze `flag-best`, `flag-board`, `flag-sound`, `flag-motion`, `flag-totals` i `flag-daily` są zachowane. Nicki wpisane przez użytkownika nie są tłumaczone. Nazwy państw są powiązane ze stałymi kodami ISO.

## Źródła i budowanie

- `index.html`, `neon.css`: interfejs i neonowa oprawa z zachowaniem zmian użytkowniczki.
- `game.js`: logika quizu, dzienne wyzwanie, udostępnianie i aktualizacja widoków.
- `i18n.js`: oba słowniki, odmiana liczebników i 195 nazw państw w każdym języku.
- `translations.json`: czytelna kopia słowników do edycji; po zmianie uruchom `python scripts/sync_i18n.py` i testy. CI sprawdza synchronizację.
- `assets.js`, `flags.js`: kompletny pakiet flag, grafika startowa PL i beztekstowa ikona dla wersji EN.
- `scripts/build_web.py`: budowanie pojedynczego HTML-a i ZIP-a offline.
- `android/`: projekt Android Studio oraz instrukcje podpisania AAB.

`python scripts/build_web.py --output-dir dist` tworzy grę do przeniesienia. GitHub Actions sprawdza tłumaczenia, wykonuje testy przeglądarkowe, buduje APK i niepodpisany AAB oraz publikuje pliki do oceny jako wydanie testowe. Nie publikuje gry w Google Play.

## Testy

`npm ci`, następnie `npx playwright install chromium` i lokalny serwer na porcie 3000. Polecenia:

```sh
npm test
node tests/migration.cjs
# Po zbudowaniu Androida:
node tests/native.cjs
```

Możesz ustawić `GAME_URL` i `CHROMIUM_PATH`. Testy obejmują kompletność słowników, 195 nazw państw, odmianę punktów, stan rundy podczas zmiany języka, ranking, wyzwanie dnia, udostępnianie, działanie offline i migrację starej pamięci podręcznej. Granice weryfikacji są opisane w `android/docs/TESTY.md`.

## Ikona

`icon-512.png` to właściwy plik użytkowniczki: glob, żółty znak zapytania i flagi Francji, Brazylii oraz Niemiec. Ten sam obraz jest używany w Androidzie i materiałach sklepu. Warianty internetowe i bezpieczne marginesy ikony adaptacyjnej są dołączone; nie użyto projektu z pucharem ani polską flagą i koroną.
