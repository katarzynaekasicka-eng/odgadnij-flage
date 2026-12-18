# Weryfikacja wersji PL / EN

Podstawa aktualizacji: `a412c03e21868fd205369c61d1b0234b61ee6fb8`. Zachowane funkcje z tej wersji: dzienne wyzwanie, udostępnianie wyniku, serie i dopasowanie rozmiaru flagi.

## Wykonane sprawdzenia

- Kompletność i zgodność kluczy słowników PL/EN oraz 195 nazw państw w każdym języku.
- Domyślny angielski przy pierwszym uruchomieniu dla `pl-PL`, `en-US` i `de-DE`, ręczny wybór i zapamiętanie języka po odświeżeniu.
- Zmiana języka podczas pytania, komunikatu odpowiedzi i potwierdzenia. Porównanie całego stanu rundy: kod flagi, kolejność odpowiedzi, wynik, życia, indeks, deadline i pozostały czas nie zmieniają się.
- Polska i angielska odmiana punktów; fallback na angielski dla brakującego polskiego klucza.
- Punkty, ochrona przed podwójną odpowiedzią, błędna odpowiedź, timeout, utrata żyć, zamiana flagi, zakończenie, ranking i zabezpieczenie nicków przed HTML.
- Zgodność dziennego wyzwania między językami, postęp dzienny i przetłumaczone napisy na udostępnianym obrazie wyniku.
- Szerokości 320, 390, 768 i 1280 px oraz powiększone teksty odpowiedzi.
- Oba języki offline po instalacji service workera, wczytanie wszystkich flag i brak obrazków przy odpowiedziach.
- Aktualizacja symulowanej starej instalacji webowej: rekordy, nicki, dźwięk, efekty, wybór języka i dane dziennego wyzwania pozostają bez zmian. Stara pamięć podręczna jest usuwana.
- Testy zapakowanego HTML-a Androida: preferencja startowa przekazana przez host, komunikaty locale ograniczone do `pl`/`en`, natywne „Wstecz”, pauza 30 sekund, wznowienie i zmiana języka podczas pauzy. Brak zewnętrznych zasobów.
- Android `assembleDebug`, `bundleRelease`, `lintRelease`: kompilacja oraz kontrola bez błędów.
- Identyfikator release pozostaje `pl.katarzynaekasicka.odgadnijflage`; wersja 1.1.3, versionCode 5, min SDK 26, target SDK 36.
- Właściwa kolorowa ikona Androida jest tym samym plikiem PNG co `icon-512.png` w repozytorium. Dodano marginesy adaptacyjne i wariant monochromatyczny.
- Projekt ZIP nie zawiera kluczy, haseł, ścieżki lokalnego SDK ani pamięci podręcznych.

- Wyłączono dzielenie AAB według języka, aby obie wersje natywnych komunikatów były zawsze dostępne offline po instalacji ze sklepu.

## Granice weryfikacji

Nie wykonano testu na fizycznym telefonie ani pełnego uruchomienia w emulatorze Android. Testy JS i kompilacja nie zastępują testu Android WebView i natywnych okien na urządzeniu. Należy sprawdzić tam również rozmiar tekstu, klawiaturę, gest Wstecz, ustawienia języka Androida 13+ i obraz ikony w launcherze.

Migrację danych potwierdzono w przeglądarce i przez zachowanie identyfikatora oraz kluczy danych Androida. Nie deklarujemy przeprowadzenia aktualizacji APK na urządzeniu. Instalacja aktualizacji Androida wymaga tego samego podpisu co wcześniejsza wersja.
