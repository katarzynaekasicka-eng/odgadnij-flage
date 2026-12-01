# Odgadnij Flagę — projekt Android / Google Play

Kompletna gra offline zapakowana do aplikacji Android. Projekt jest niezależny od GitHub Pages; publikacja zmian tutaj nie zmienia strony internetowej.

**Zacznij od [instrukcji Google Play](docs/GOOGLE-PLAY.md).**

## Pliki

- `../index.html` i moduły JS/CSS (repozytorium) lub `game-source/index.html` (samowystarczalny HTML w ZIP-ie): pełna gra PL/EN z grafikami. Gradle automatycznie tworzy zasoby lokalne.
- `MainActivity.java`: bezpieczny lokalny host, przycisk Wstecz i cykl życia Androida.
- `docs/`: instrukcja podpisania AAB, roboczy opis sklepu i polityka prywatności.
- `keystore.properties.example`: przykład konfiguracji własnego klucza, bez sekretów.

## Budowanie

Android Studio: otwórz ten katalog. Projekt zawiera Gradle Wrapper.

Terminal (SDK 36 i JDK 17+):

```sh
./gradlew :app:assembleDebug :app:bundleRelease :app:lintRelease
```

Bez własnego klucza release AAB pozostaje **niepodpisany**. APK debug jest wyłącznie do testów. Klucz testowy powstaje automatycznie w `.local/debug.keystore` przy pierwszej kompilacji; nie jest dołączany do projektu.

Przed publikacją przetestuj aplikację na rzeczywistym telefonie i podpisz AAB własnym kluczem przesyłania.

GitHub Actions automatycznie tworzy testowy APK, niepodpisany AAB i projekt ZIP w wydaniu przedpremierowym. Nie publikuje aplikacji w Google Play i nie używa klucza produkcyjnego.

Wersja Android 1.1.0 (versionCode 2) zawiera Polski / English i właściwą ikonę. `native-hooks.js` synchronizuje język z hostem przez komunikaty ograniczone do lokalnego originu. Testy oraz granice weryfikacji: [TESTY.md](docs/TESTY.md).
