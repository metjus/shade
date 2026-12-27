# shade

## Namiešaj (`namiesaj/`)

Hra na miešanie farieb: dostaneš cieľovú farbu, pridávaš kvapky pigmentov a snažíš sa trafiť čo najpresnejšie.

- Čisté HTML/CSS/JS, bez buildu. Stačí nahrať priečinok `namiesaj/` na hosting (napr. `shade.sk/namiesaj/`).
- Miešanie ako skutočné farby (Kubelka–Munk, knižnica [spectral.js](https://github.com/rvanwijnen/spectral.js), MIT, v `namiesaj/vendor/`).
- Paleta je simulácia hustej farby vo WebGL2 (`paint.js`), ťahaním prsta alebo myši sa farba rozotiera. Bez WebGL2 sa ukáže plochá škvrna.
- Pozadie stránky je cieľová farba: keď je zmes presná, splynie s ním.
- Presnosť podľa CIEDE2000 (rozdiel farieb, ako ho vníma oko).
- Režimy: denná farba (rovnaká pre všetkých v daný deň), náhodná, vlastná. Najlepšie skóre sa ukladá v prehliadači.
- Ovládanie: klik = pridať kvapku, „− n“ pod pigmentom alebo pravý klik = ubrať, klávesy 1–9 (Shift = ubrať), Ctrl+Z = späť.
- Recept sa odomkne po 15 pridaných kvapkách, treba ho 3 s podržať a potom sa skóre nezapisuje (`RECIPE_AFTER`, `RECIPE_HOLD` v `game.js`).
- Písmo Host Grotesk (OFL) je priamo v `namiesaj/fonts/`, nič sa neťahá z cudzích serverov.

Lokálne: `python3 -m http.server` v koreni repa a otvor `http://localhost:8000/namiesaj/`.
