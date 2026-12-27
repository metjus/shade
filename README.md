# shade

## Namiešaj (`namiesaj/`)

Hra na miešanie farieb: dostaneš cieľovú farbu, pridávaš kvapky pigmentov a snažíš sa trafiť čo najpresnejšie.

- Čisté HTML/CSS/JS, bez buildu. Stačí nahrať priečinok `namiesaj/` na hosting (napr. `shade.sk/namiesaj/`).
- V okne je cieľová farba. Hráč kvapká pigmenty (celá alebo polovičná kvapka) a mieša ich ručne ťahaním, nič sa nemieša samo.
- Po Hotovo je zmes zamknutá. Dá sa skúsiť tá istá farba znova od začiatku alebo ísť na ďalšiu.
- Percentá sa ukážu až po Hotovo, keď sa zmes vysunie vedľa cieľa. Hodnotí sa farba, ktorá je naozaj na palete, takže nepremiešané miesta skóre znižujú.
- Paleta je simulácia hustej farby vo WebGL2 (`paint.js`): hromada ostáva vcelku, kvapka odtlačí farbu do strán a ťah ju skladá do pruhov. Bez WebGL2 sa ukáže plochá, už zmiešaná škvrna.
- Miešanie ako skutočné farby (Kubelka–Munk, [spectral.js](https://github.com/rvanwijnen/spectral.js), MIT, v `namiesaj/vendor/`), presnosť podľa CIEDE2000.
- Režimy: denná farba (rovnaká pre všetkých v daný deň), náhodná, vlastná. Najlepšie skóre sa ukladá v prehliadači.
- Klávesy 1–9 pridajú kvapku, Ctrl+Z je späť.
- Písmo Host Grotesk (OFL) je v `namiesaj/fonts/`, nič sa neťahá z cudzích serverov.

Lokálne: `python3 -m http.server` v koreni repa a otvor `http://localhost:8000/namiesaj/`.
