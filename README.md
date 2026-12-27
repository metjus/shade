# shade

## Namiešaj (`namiesaj/`)

Hra na miešanie farieb: dostaneš cieľovú farbu, pridávaš kvapky pigmentov a snažíš sa trafiť čo najpresnejšie.

- Čisté HTML/CSS/JS, bez buildu. Stačí nahrať priečinok `namiesaj/` na hosting (napr. `shade.sk/namiesaj/`).
- Miešanie ako skutočné farby (Kubelka–Munk, knižnica [spectral.js](https://github.com/rvanwijnen/spectral.js), MIT, v `namiesaj/vendor/`).
- Presnosť podľa CIEDE2000 (rozdiel farieb, ako ho vníma oko).
- Režimy: denná farba (rovnaká pre všetkých v daný deň), náhodná, vlastná. Najlepšie skóre sa ukladá v prehliadači.
- Ovládanie: klik = pridať kvapku, pravý klik / dlhé podržanie = ubrať, klávesy 1–9, Ctrl+Z = späť.

Lokálne: `python3 -m http.server` v koreni repa a otvor `http://localhost:8000/namiesaj/`.
