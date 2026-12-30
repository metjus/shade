<?php
// Vzhľad e-mailu s dopytom. Tabuľky a štýly priamo v značkách kvôli Outlooku a Gmailu, bez vonkajších obrázkov.
declare(strict_types=1);

function dopytText(array $d): string
{
    $riadky = ['Záujem o: ' . $d['tema']];
    if ($d['meno'] !== '') $riadky[] = 'Meno: ' . $d['meno'];
    $riadky[] = 'E-mail: ' . $d['email'];
    if ($d['web'] !== '') $riadky[] = 'Web: ' . $d['web'];
    return implode("\r\n", $riadky) . "\r\n\r\n" . str_replace("\n", "\r\n", $d['sprava']) . "\r\n";
}

function dopytHtml(array $d): string
{
    $h = fn(string $s): string => htmlspecialchars($s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    $pismo = "font-family:Arial,Helvetica,sans-serif;";
    $odkaz = fn(string $url, string $text): string => '<a href="' . $h($url) . '" style="color:#c70f35;text-decoration:underline">' . $h($text) . '</a>';

    $udaje = [];
    if ($d['meno'] !== '') $udaje['Meno'] = $h($d['meno']);
    $udaje['E-mail'] = $odkaz('mailto:' . $d['email'], $d['email']);
    if ($d['web'] !== '') {
        $url = preg_match('~^https?://~i', $d['web']) ? $d['web'] : 'https://' . $d['web'];
        $udaje['Web'] = filter_var($url, FILTER_VALIDATE_URL) ? $odkaz($url, $d['web']) : $h($d['web']);
    }
    $udaje['Prijaté'] = $h($d['cas']);
    $riadky = '';
    foreach ($udaje as $nazov => $hodnota) {
        $riadky .= '<tr><td width="90" valign="top" style="' . $pismo . 'width:90px;padding:11px 12px 11px 0;border-top:1px solid #eadfe3;font-size:15px;line-height:22px;color:#6d545d">' . $nazov
            . '</td><td valign="top" style="' . $pismo . 'padding:11px 0;border-top:1px solid #eadfe3;font-size:15px;line-height:22px;color:#17090f;word-break:break-word">' . $hodnota . '</td></tr>';
    }
    $tema = $h($d['tema']);
    $sprava = nl2br($h($d['sprava']), false);
    $kto = $h($d['meno'] !== '' ? $d['meno'] : $d['email']);
    $nahlad = $h(mb_substr(preg_replace('/\s+/u', ' ', $d['sprava']) ?? '', 0, 110));
    $odpoved = $h('mailto:' . $d['email'] . '?subject=' . rawurlencode('Re: Dopyt z webu: ' . $d['tema']));

    return <<<HTML
<!doctype html>
<html lang="sk"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><title>Dopyt z webu: $tema</title></head>
<body style="margin:0;padding:0;background:#f7f1f3">
<div style="display:none;max-height:0;overflow:hidden;font-size:1px;color:#f7f1f3">$nahlad</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f7f1f3"><tr><td align="center" style="padding:28px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px">
<tr><td bgcolor="#17090f" style="background:#17090f;padding:26px 32px 30px;border-radius:14px 14px 0 0;border-bottom:4px solid #fa2348">
<div style="{$pismo}font-size:24px;line-height:28px;font-weight:bold;letter-spacing:-1.5px;color:#ffffff">shade<span style="color:#ff4562">.sk</span></div>
<div style="{$pismo}font-size:15px;line-height:22px;color:#dccfd4;padding-top:34px">Nový dopyt, $kto</div>
<div style="{$pismo}font-size:36px;line-height:42px;font-weight:bold;letter-spacing:-1.2px;color:#ffffff;padding-top:4px;word-break:break-word">$tema</div>
</td></tr>
<tr><td bgcolor="#ffffff" style="background:#ffffff;padding:30px 32px 34px;border-radius:0 0 14px 14px">
<div style="{$pismo}font-size:18px;line-height:29px;color:#17090f;word-break:break-word;padding-bottom:28px">$sprava</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">$riadky</table>
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-top:22px"><tr><td bgcolor="#d3123a" style="background:#d3123a;border-radius:99px">
<a href="$odpoved" style="{$pismo}display:inline-block;padding:15px 28px;font-size:16px;line-height:20px;font-weight:bold;color:#ffffff;text-decoration:none">Odpovedať klientovi</a>
</td></tr></table>
</td></tr>
<tr><td style="{$pismo}padding:18px 32px;font-size:13px;line-height:20px;color:#6d545d">Správa prišla z kontaktného formulára na shade.sk.</td></tr>
</table></td></tr></table>
</body></html>
HTML;
}
