# shade

Web shade.sk (HTML, CSS, JS a PHP 8.1 alebo novšie pre formulár).

- `zdroj/web.html` je text a štruktúra všetkých stránok.
- `node zdroj/zostavit.js` z neho vytvorí stránky, mapu webu a `robots.txt` v priečinku `web/`. Tie neupravujte ručne.
- Po zmene ktoréhokoľvek súboru CSS alebo JS tiež spustite `node zdroj/zostavit.js`, inak návštevníkom zostane stará verzia až 8 dní.
- Štýly, skripty a obrázky sú priamo vo `web/`.

## Nasadenie

Na hosting patrí obsah priečinka `web/` vrátane súboru `.htaccess`. Pri prepojení s GitHubom na HostCreators: Aplikácie z GIT, vetva `main`, cesta k web adresáru `web`.

## Odosielanie z formulára

Ak server nepovolí funkciu `mail()`, formulár posiela cez schránku. Do súboru `.env` o priečinok vyššie než `web/` (WebAdmin, pole „Obsah .env súboru“) patrí:

```
SMTP_USER=hello@shade.sk
SMTP_PASSWORD=heslo schránky
```

Pri ručnom nahrávaní stačí namiesto `.env` nahrať k ostatným súborom `heslo.php`, ktorý vráti heslo ako text. Heslo nikdy nedávajte do repozitára. Predvolený server je `smtp.hostcreators.sk`, port 465, zmeniť sa dá cez `SMTP_HOST` a `SMTP_PORT`.
