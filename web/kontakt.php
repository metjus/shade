<?php
// Príjem správ z kontaktného formulára. Odpovedá vždy vo formáte JSON.
declare(strict_types=1);

require __DIR__ . '/posta.php';
require __DIR__ . '/smtp.php';

const PRIJEMCA = 'hello@shade.sk';
const ODOSIELATEL = 'hello@shade.sk'; // schránka musí existovať na tej istej doméne
const LIMIT_ZA_HODINU = 5;

ini_set('display_errors', '0');
mb_internal_encoding('UTF-8');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

function odpoved(int $kod, string $chyba = '', string $dovod = ''): never
{
    http_response_code($kod);
    echo json_encode(($chyba === '' ? ['ok' => true] : ['ok' => false, 'error' => $chyba]) + ($dovod === '' ? [] : ['kod' => $dovod]), JSON_UNESCAPED_UNICODE);
    exit;
}

function pole(string $nazov, int $max, bool $riadky = false): string
{
    $hodnota = $_POST[$nazov] ?? '';
    if (!is_string($hodnota) || !mb_check_encoding($hodnota, 'UTF-8')) {
        odpoved(422, 'Správa obsahuje neplatné znaky.');
    }
    $hodnota = str_replace(["\r\n", "\r"], "\n", $hodnota);
    // Mimo textu správy nesmie prejsť nový riadok, inak by sa dali podvrhnúť hlavičky e-mailu.
    $hodnota = preg_replace($riadky ? '/[^\P{C}\n\t]/u' : '/\p{C}+/u', $riadky ? '' : ' ', $hodnota) ?? '';
    $hodnota = trim($hodnota);
    if (mb_strlen($hodnota) > $max) {
        odpoved(422, 'Niektoré pole je príliš dlhé.');
    }
    return $hodnota;
}

/** Vráti false, keď z jednej adresy prišlo za hodinu priveľa správ. */
function volnyLimit(string $ip): bool
{
    $subor = @fopen(sys_get_temp_dir() . '/shade-kontakt.json', 'c+');
    if ($subor === false || !flock($subor, LOCK_EX)) {
        return true; // radšej prijať správu, než stratiť dopyt
    }
    $zaznamy = json_decode((string) stream_get_contents($subor), true);
    $teraz = time();
    $zaznamy = array_filter(is_array($zaznamy) ? $zaznamy : [], fn($z) => is_array($z) && ($z[1] ?? 0) > $teraz - 3600);
    $odtlacok = hash_hmac('sha256', $ip, __FILE__ . gmdate('Y-m-d'));
    $volne = count(array_filter($zaznamy, fn($z) => $z[0] === $odtlacok)) < LIMIT_ZA_HODINU;
    if ($volne) {
        $zaznamy[] = [$odtlacok, $teraz];
    }
    ftruncate($subor, 0);
    rewind($subor);
    fwrite($subor, (string) json_encode(array_values($zaznamy)));
    fclose($subor);
    return $volne;
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    header('Allow: POST');
    odpoved(405, 'Formulár odošlite zo stránky.');
}
$povod = $_SERVER['HTTP_ORIGIN'] ?? '';
$domena = parse_url($povod, PHP_URL_HOST);
$ocakavana = parse_url('http://' . ($_SERVER['HTTP_HOST'] ?? ''), PHP_URL_HOST);
if (!is_string($domena) || strcasecmp($domena, (string) $ocakavana) !== 0) {
    odpoved(403, 'Formulár odošlite zo stránky.');
}
if (pole('kontrola', 500) !== '') {
    odpoved(200); // robot vyplnil skryté pole, správa sa zahodí
}

$temy = ['Nový web', 'Redizajn', 'Oprava chýb', 'SEO', 'Správa webu'];
$tema = $temy[(int) pole('service', 1)] ?? $temy[0];
$meno = pole('person', 80);
$email = pole('email', 180);
$web = pole('website', 300);
$sprava = pole('message', 1500, true);

if (filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
    odpoved(422, 'Zadajte platnú e-mailovú adresu.');
}
if ($sprava === '') {
    odpoved(422, 'Stručne opíšte, čo potrebujete.');
}
if (!volnyLimit($_SERVER['REMOTE_ADDR'] ?? '')) {
    odpoved(429, 'Z vašej siete prišlo za hodinu priveľa správ. Napíšte mi, prosím, priamo na ' . PRIJEMCA . '.');
}

$dopyt = [
    'tema' => $tema, 'meno' => $meno, 'email' => $email, 'web' => $web, 'sprava' => $sprava,
    'cas' => (new DateTimeImmutable('now', new DateTimeZone('Europe/Bratislava')))->format('j. n. Y, H:i'),
];
$hranica = 'shade-' . bin2hex(random_bytes(12));
$cast = fn(string $typ, string $obsah): string => "--$hranica\r\nContent-Type: $typ; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n"
    . chunk_split(base64_encode($obsah)) . "\r\n";

$predmet = mb_encode_mimeheader('Dopyt z webu: ' . $tema . ($meno !== '' ? ', ' . $meno : ''), 'UTF-8', 'B', "\r\n");
$telo = $cast('text/plain', dopytText($dopyt)) . $cast('text/html', dopytHtml($dopyt)) . "--$hranica--\r\n";
$heslo = nastavenie('SMTP_PASSWORD');
$ucet = nastavenie('SMTP_USER', ODOSIELATEL);
$hlavicky = [
    'From' => 'shade.sk <' . ($heslo === '' ? ODOSIELATEL : $ucet) . '>',
    'Reply-To' => $email,
    'MIME-Version' => '1.0',
    'Content-Type' => 'multipart/alternative; boundary="' . $hranica . '"',
];

if ($heslo !== '') {
    $cela = $hlavicky + ['To' => PRIJEMCA, 'Subject' => $predmet, 'Date' => date(DATE_RFC2822), 'Message-ID' => '<' . bin2hex(random_bytes(12)) . '@shade.sk>'];
    $riadky = array_map(fn(string $k, string $v): string => "$k: $v", array_keys($cela), $cela);
    $chyba = posliSmtp($ucet, $heslo, PRIJEMCA, implode("\r\n", $riadky) . "\r\n\r\n" . $telo);
} else {
    // Bez hesla skúsime funkciu servera. Niektoré hostingy odmietnu parameter -f, preto druhý pokus bez neho.
    $chyba = @mail(PRIJEMCA, $predmet, $telo, $hlavicky, '-f' . ODOSIELATEL) || @mail(PRIJEMCA, $predmet, $telo, $hlavicky) ? '' : 'mail';
}
if ($chyba !== '') {
    error_log('Formulár shade.sk: správa sa neodoslala (' . $chyba . ')');
    odpoved(502, 'Server správu neprijal. Skúste to znova alebo mi ju pošlite priamo na ' . PRIJEMCA . '.', $chyba);
}
odpoved(200, '', $heslo !== '' ? 'smtp' : 'mail'); // kód prezradí, ktorou cestou správa odišla
