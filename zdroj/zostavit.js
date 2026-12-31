// Z jedného zdroja (web.html) zostaví samostatné stránky do priečinka web/. Spustenie: node zdroj/zostavit.js
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto'), vm = require('vm');
const WEB = path.join(__dirname, '..', 'web'), ADRESA = 'https://shade.sk';
const src = fs.readFileSync(path.join(__dirname, 'web.html'), 'utf8');
const esc = s => s.replace(/&(?!\w+;)/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

// adresa: [titulok, popis]
const STRANKY = {
  'projekty': ['Projekty a ukážky webov | shade.sk', 'Vybrané weby, ktoré som navrhol a naprogramoval: elektroinštalácie, 3D tlač, herné portály aj online nástroje. Pozrite si ich v náhľade.'],
  'preco-ja': ['Prečo si nechať urobiť web odo mňa | shade.sk', 'Web navrhujem aj programujem sám, takže všetko riešite s jedným človekom. Doména, kód aj prístupy zostanú vaše.'],
  'spolupraca': ['Ako prebieha tvorba webu | shade.sk', 'Od prvej správy cez cenovú ponuku a návrh až po spustenie webu. Pozrite si na príklade, čo sa v ktorom kroku deje.'],
  'prevadzkovatel': ['Prevádzkovateľ a kontaktné údaje | shade.sk', 'Kto prevádzkuje shade.sk: obchodné meno, miesto podnikania, IČO, kontakt a orgán dozoru.'],
  'ochrana-udajov': ['Ochrana osobných údajov | shade.sk', 'Aké osobné údaje na shade.sk spracúvam, prečo, ako dlho a aké máte práva.'],
  'cookies': ['Cookies | shade.sk', 'Informácie o používaní cookies na shade.sk.'],
  'podmienky': ['Obchodné podmienky | shade.sk', 'Podmienky pre tvorbu, úpravy a správu webov: objednávka, cena, platba, odovzdanie a autorské práva.'],
  'reklamacie': ['Reklamácie | shade.sk', 'Ako nahlásiť chybu na dodanom webe a ako prebieha jej vybavenie.'],
  'odstupenie': ['Odstúpenie od zmluvy | shade.sk', 'Ako môže spotrebiteľ odstúpiť od zmluvy uzavretej na diaľku, s lehotou a vzorovým formulárom.'],
};

const cast = (od, po) => { const a = src.indexOf(od), b = src.indexOf(po, a); if (a < 0 || b < 0) throw Error('chýba ' + od); return src.slice(a, b + po.length); };
const sekcia = id => { const m = src.match(new RegExp('<section class="[^"]*" id="' + id + '" hidden>[\\s\\S]*?\\n?</section>')); if (!m) throw Error('chýba ' + id); return m[0].replace(' hidden>', '>'); };
const hlava = src.slice(0, src.indexOf('<main>')), pata = src.slice(src.indexOf('</main>'));
const uvod = cast('<div id="landing">', '<section class="page wrap" id="kontakt"></section>\n</div>');

// Služby a projekty sú napísané v skriptoch. Vložíme ich aj priamo do HTML, aby ich videli vyhľadávače bez JavaScriptu.
function sluzby() {
  const el = { sluzby: { innerHTML: '', childElementCount: 0 }, kontakt: { set innerHTML(x) { throw 'hotovo'; } } };
  try { vm.runInNewContext(fs.readFileSync(path.join(WEB, 'inquiry.js'), 'utf8'), { document: { getElementById: id => el[id] } }); } catch (e) { if (e !== 'hotovo') throw e; }
  return el.sluzby.innerHTML.trim();
}
function projekty() {
  const m = fs.readFileSync(path.join(WEB, 'projects.js'), 'utf8').match(/const projects = (\[[\s\S]*?\n  \])\.map/);
  return '<div class="pj-static"><h1>Vybrané práce</h1>' + vm.runInNewContext(m[1]).map(([d, typ, text]) =>
    `\n<h2><a href="https://${d}/" rel="noopener">${d}</a></h2><p><b>${esc(typ)}.</b> ${esc(text)}</p>`).join('') + '\n</div>';
}

const osoba = { '@type': 'ProfessionalService', '@id': ADRESA + '/#firma', name: 'shade.sk', url: ADRESA + '/', email: 'hello@shade.sk', image: ADRESA + '/nahlad.jpg',
  description: 'Tvorba webových stránok, redizajn, opravy, SEO a správa webov.', founder: { '@type': 'Person', name: 'Matúš Šturdík' },
  address: { '@type': 'PostalAddress', streetAddress: 'Nová 407', postalCode: '925 32', addressLocality: 'Veľká Mača', addressCountry: 'SK' },
  areaServed: { '@type': 'Country', name: 'Slovensko' },
  hasOfferCatalog: { '@type': 'OfferCatalog', name: 'Služby', itemListElement: ['Tvorba webových stránok', 'Redizajn webu', 'Oprava chýb na webe', 'SEO a rýchlosť webu', 'Správa webu'].map(name => ({ '@type': 'Offer', itemOffered: { '@type': 'Service', name } })) } };

function stranka(id, obsah, titulok, popis, skripty) {
  const url = ADRESA + (id ? `/${id}/` : '/');
  const data = id ? { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'shade.sk', item: ADRESA + '/' }, { '@type': 'ListItem', position: 2, name: titulok.split(' | ')[0], item: url }] }
    : { '@context': 'https://schema.org', '@graph': [{ '@type': 'WebSite', '@id': ADRESA + '/#web', url: ADRESA + '/', name: 'shade.sk', inLanguage: 'sk', publisher: { '@id': ADRESA + '/#firma' } }, osoba] };
  let h = hlava
    .replace(/<title>[\s\S]*?<\/title>/, () => `<title>${esc(titulok)}</title>`)
    .replace(/<meta name="description"[^>]*>/, () => `<meta name="description" content="${esc(popis)}">`)
    .replace(/<link rel="canonical"[^>]*>/, () => `<link rel="canonical" href="${url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="shade.sk">
<meta property="og:locale" content="sk_SK">
<meta property="og:title" content="${esc(titulok)}">
<meta property="og:description" content="${esc(popis)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${ADRESA}/nahlad.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="shade.sk: Navrhnem a naprogramujem váš web">
<meta name="twitter:card" content="summary_large_image">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<script type="application/ld+json">${JSON.stringify(data)}</script>`)
    .replace(/<script defer src="([^"]+)"><\/script>\n/g, (z, s) => skripty.includes(s) ? z : '');
  if (id) h = h.replace(/<link rel="preload" href="glass\.webp"[^>]*>\n/, '');
  let html = h + '<main>\n' + obsah + '\n' + pata;
  html = html.replace(/href="#([\w-]+)"/g, (z, k) => STRANKY[k] ? `href="/${k}/"` + (k === id ? ' aria-current="page"' : '') : /^(ne|down)$/.test(k) || !id ? z : `href="/${k === 'uvod' ? '' : '#' + k}"`);
  html = html.replace(/(src|href)="(?!https?:|[/#]|mailto:|tel:|data:)([^"]+)"/g, '$1="/$2"');
  return html.replace(/(src|href)="\/([\w-]+\.(?:css|js))"/g, (z, a, subor) => `${a}="/${subor}?v=${verzia(subor)}"`);
}
// Hosting necháva štýly a skripty v prehliadači 8 dní. Po každej zmene preto dostanú novú adresu, aby sa starý skript nestretol s novou stránkou.
function verzia(subor) { return crypto.createHash('sha256').update(fs.readFileSync(path.join(WEB, subor))).digest('hex').slice(0, 10); }
const zapis = (kam, text) => { const f = path.join(WEB, kam); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); };

zapis('index.html', stranka('', uvod
  .replace('id="sluzby"></section>', () => 'id="sluzby">\n' + sluzby() + '\n</section>')
  .replace('id="kontakt"></section>', 'id="kontakt"><h2>Kontakt</h2><p><a href="mailto:hello@shade.sk">hello@shade.sk</a></p></section>'),
  src.match(/<title>([\s\S]*?)<\/title>/)[1], src.match(/<meta name="description" content="([^"]*)"/)[1], ['inquiry.js', 'motion.js', 'main.js', 'helix.js', 'home.js']));
for (const [id, [titulok, popis]] of Object.entries(STRANKY)) {
  const obsah = id === 'projekty' ? sekcia(id).replace('></section>', () => '>\n' + projekty() + '\n</section>') : sekcia(id);
  zapis(id + '/index.html', stranka(id, obsah, titulok, popis, ['motion.js', 'main.js', ...(id === 'projekty' ? ['projects.js'] : [])]));
}
zapis('404.html', stranka('404', '<section class="page wrap legal" id="chyba">\n <h1>Táto stránka tu nie je</h1>\n <p>Adresa sa mohla zmeniť alebo je v nej preklep.</p>\n <p><a href="/">Prejsť na úvod</a></p>\n</section>', 'Stránka sa nenašla | shade.sk', 'Táto stránka na shade.sk neexistuje.', ['motion.js', 'main.js'])
  .replace(/<link rel="canonical"[^>]*>/, '<meta name="robots" content="noindex">').replace(/<script type="application\/ld\+json">.*?<\/script>\n/, ''));
zapis('sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + ['', ...Object.keys(STRANKY)].map(id => ` <url><loc>${ADRESA}/${id && id + '/'}</loc></url>`).join('\n') + '\n</urlset>\n');
zapis('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${ADRESA}/sitemap.xml\n`);
console.log('Hotovo:', Object.keys(STRANKY).length + 1, 'stránok');
