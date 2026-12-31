<?php
// Odoslanie e-mailu cez prihlásenú schránku (SMTP). Heslo nikdy nepatrí do repozitára, číta sa z .env mimo webového priečinka.
declare(strict_types=1);

/** Nastavenie z premenných prostredia alebo zo súboru .env o priečinok vyššie, než je web. */
function nastavenie(string $nazov, string $inak = ''): string
{
    static $subor = null;
    if ($subor === null) {
        $subor = [];
        $cesta = dirname(__DIR__) . '/.env';
        foreach (@is_readable($cesta) ? (array) @file($cesta, FILE_IGNORE_NEW_LINES) : [] as $riadok) {
            if (preg_match('/^\s*(SMTP_[A-Z]+)\s*=\s*(.*?)\s*$/', (string) $riadok, $m)) {
                $subor[$m[1]] = preg_match('/^(["\'])(.*)\1$/', $m[2], $u) ? $u[2] : $m[2];
            }
        }
    }
    $hodnota = $subor[$nazov] ?? getenv($nazov);
    return is_string($hodnota) && $hodnota !== '' ? $hodnota : $inak;
}

/** Vráti '' po prijatí správy serverom, inak krátky kód chyby bez citlivých údajov. */
function posliSmtp(string $ucet, string $heslo, string $komu, string $sprava): string
{
    $host = nastavenie('SMTP_HOST', 'smtp.hostcreators.sk');
    $spojenie = @stream_socket_client('ssl://' . $host . ':' . (int) nastavenie('SMTP_PORT', '465'), $c, $t, 10);
    if ($spojenie === false) {
        return 'smtp-spojenie';
    }
    stream_set_timeout($spojenie, 15);
    $krok = function (?string $prikaz, int $cakam) use ($spojenie): bool {
        if ($prikaz !== null && @fwrite($spojenie, $prikaz . "\r\n") === false) {
            return false;
        }
        do {
            $riadok = fgets($spojenie, 1024);
            if ($riadok === false) {
                return false;
            }
        } while (($riadok[3] ?? '') === '-');
        return (int) substr($riadok, 0, 3) === $cakam;
    };
    // Riadok, ktorý sa začína bodkou, by server považoval za koniec správy.
    $telo = preg_replace('/^\./m', '..', rtrim($sprava, "\r\n"));
    $chyba = match (false) {
        $krok(null, 220) && $krok('EHLO shade.sk', 250) => 'smtp-uvod',
        $krok('AUTH LOGIN', 334) && $krok(base64_encode($ucet), 334) && $krok(base64_encode($heslo), 235) => 'smtp-prihlasenie',
        $krok("MAIL FROM:<$ucet>", 250) && $krok("RCPT TO:<$komu>", 250) => 'smtp-adresa',
        $krok('DATA', 354) && $krok($telo . "\r\n.", 250) => 'smtp-obsah',
        default => '',
    };
    @fwrite($spojenie, "QUIT\r\n");
    fclose($spojenie);
    return $chyba;
}
