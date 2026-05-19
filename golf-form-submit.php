<?php
/* =========================================================
 * Golf Getaways — lead-formulär: mejl-endpoint
 * ---------------------------------------------------------
 * Tar emot JSON-payload från golf-form.js (POST), validerar,
 * filtrerar bort honungsfälle-träffar och skickar ett snyggt
 * formaterat mejl till den konfigurerade mottagaren.
 *
 * Endpoint:    POST /golf-form-submit.php
 * Content-Type: application/json
 *
 * Svar:
 *   200 + { ok: true }      vid lyckat utskick
 *   400 + { error: "…" }    vid valideringsfel
 *   405 + { error: "…" }    vid fel HTTP-metod
 *   429 + { error: "…" }    vid rate-limit
 *   500 + { error: "…" }    vid serverfel
 * ========================================================= */

/* =========================================================
 *  ⚠️  KONFIGURATION  —  ändra här innan du går live  ⚠️
 * ========================================================= */

/**  Mottagaradress för leads. BYT UT MOT RIKTIG ADRESS.  */
const TO_EMAIL       = 'leads@example.com';

/**  Avsändare som visas i mejl-headern. Bör vara på
 *   samma domän som webbservern (annars riskerar
 *   SPF/DMARC att blocka utskicket).                     */
const FROM_EMAIL     = 'no-reply@golfgetaways.se';
const FROM_NAME      = 'Golf Getaways · Lead-formulär';

/**  Prefix i ämnesraden — gör inkorgsfiltrering enklare. */
const SUBJECT_PREFIX = '[GG-lead] ';

/**  Lägg till tillåtna origins här om formuläret hostas
 *   på en annan domän än PHP-endpointen. Annars lämna
 *   tom array.                                            */
const ALLOWED_ORIGINS = [
    // 'https://golfgetaways.se',
    // 'https://www.golfgetaways.se',
];

/**  Mappa fält-id → läsbar etikett i mejlet. Lägg till
 *   nya fält här om du utökar QUESTIONS/CONTACT_FIELDS
 *   i golf-form.js.                                       */
const LABELS = [
    'resetyp'    => 'Reseform',
    'antal'      => 'Antal resenärer',
    'tid'        => 'Tidsperiod',
    'flyg'       => 'Flygresa',
    'handicap'   => 'Handicap',
    'budget'     => 'Budget per person',
    'namn'       => 'Namn',
    'email'      => 'E-post',
    'telefon'    => 'Telefon',
    'meddelande' => 'Övrig info',
];

/* =========================================================
 *  BOOTSTRAP — headers & metod-check
 * ========================================================= */
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

// CORS endast om en uttrycklig lista har konfigurerats.
if (!empty(ALLOWED_ORIGINS) && !empty($_SERVER['HTTP_ORIGIN'])) {
    $origin = $_SERVER['HTTP_ORIGIN'];
    if (in_array($origin, ALLOWED_ORIGINS, true)) {
        header('Access-Control-Allow-Origin: ' . $origin);
        header('Vary: Origin');
        header('Access-Control-Allow-Methods: POST, OPTIONS');
        header('Access-Control-Allow-Headers: Content-Type');
    }
}
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['error' => 'Endast POST tillåts.']);
    exit;
}

/* =========================================================
 *  LÄS & PARSA JSON
 * ========================================================= */
$raw = file_get_contents('php://input');
if ($raw === false || strlen($raw) > 65536) {        // 64 KB hård gräns
    http_response_code(400);
    echo json_encode(['error' => 'Ogiltig request-body.']);
    exit;
}
$data = json_decode($raw, true);
if (!is_array($data)) {
    http_response_code(400);
    echo json_encode(['error' => 'Ogiltig JSON.']);
    exit;
}

/* =========================================================
 *  HONEYPOT — botfilter
 *  ---------------------------------------------------------
 *  Formuläret har ett dolt fält "hp_website" som riktiga
 *  användare aldrig fyller i. Är det ifyllt = bot.
 *  Vi svarar 200 OK ändå så att den inte försöker igen.
 * ========================================================= */
if (!empty($data['hp_website'])) {
    echo json_encode(['ok' => true]);
    exit;
}

/* =========================================================
 *  ENKEL RATE-LIMIT (per IP, max 10 / timme)
 *  Sparar tidsstämplar i temp-fil — räcker för låg trafik.
 *  För hög trafik: byt mot Redis/Memcached eller liknande.
 * ========================================================= */
$ip = $_SERVER['REMOTE_ADDR'] ?? '0.0.0.0';
$rateFile = sys_get_temp_dir() . '/gg-lead-rate-' . md5($ip) . '.log';
$now = time();
$recent = [];
if (is_readable($rateFile)) {
    $recent = array_filter(
        array_map('intval', explode("\n", trim((string) @file_get_contents($rateFile)))),
        function ($t) use ($now) { return $t > $now - 3600; }   // senaste timmen
    );
}
if (count($recent) >= 10) {
    http_response_code(429);
    echo json_encode(['error' => 'För många försök från denna anslutning. Försök igen senare.']);
    exit;
}
$recent[] = $now;
@file_put_contents($rateFile, implode("\n", $recent));

/* =========================================================
 *  VALIDERING
 * ========================================================= */

/** Säker strängläsare — trimmar, kapar CRLF (header-injektion)
 *  och begränsar längd. */
function gf_str(array $arr, string $key, int $max = 500): string {
    if (!isset($arr[$key])) return '';
    $v = is_string($arr[$key]) ? $arr[$key] : '';
    $v = preg_replace('/[\r\n]+/', ' ', $v);
    return mb_substr(trim($v), 0, $max);
}

$namn  = gf_str($data, 'namn', 120);
$email = filter_var(gf_str($data, 'email', 200), FILTER_VALIDATE_EMAIL);

if ($namn === '' || $email === false) {
    http_response_code(400);
    echo json_encode(['error' => 'Namn och giltig e-post krävs.']);
    exit;
}

/* =========================================================
 *  BYGG MEJLET
 * ========================================================= */
$body  = "Ny förfrågan från lead-formuläret på golfgetaways.se\n";
$body .= str_repeat('=', 60) . "\n\n";

$colWidth = 22;        // bredd på etikett-kolumnen
foreach (LABELS as $key => $label) {
    if (!isset($data[$key]) || $data[$key] === '' || $data[$key] === null) continue;
    $val = $data[$key];
    if (is_array($val)) $val = implode(', ', $val);
    $val = preg_replace("/\r\n|\r/", "\n", (string) $val);

    // Multilinefält (t.ex. meddelandet) — visa indragna
    if (strpos($val, "\n") !== false) {
        $indented = preg_replace('/^/m', str_repeat(' ', $colWidth), $val);
        $body .= rtrim(str_pad($label . ':', $colWidth)) . "\n" . $indented . "\n";
    } else {
        $body .= str_pad($label . ':', $colWidth) . $val . "\n";
    }
}

$body .= "\n" . str_repeat('-', 60) . "\n";
$body .= str_pad('Skickat:',   $colWidth) . date('Y-m-d H:i:s') . "\n";
$body .= str_pad('Sida:',      $colWidth) . gf_str($data, '_page', 200) . "\n";
$body .= str_pad('IP-adress:', $colWidth) . $ip . "\n";
$ua = $_SERVER['HTTP_USER_AGENT'] ?? '-';
$body .= str_pad('User-Agent:', $colWidth) . mb_substr((string) $ua, 0, 180) . "\n";

/* =========================================================
 *  HEADERS
 * ========================================================= */
$nameHdr = mb_encode_mimeheader(FROM_NAME, 'UTF-8', 'B');
$subjHdr = mb_encode_mimeheader(SUBJECT_PREFIX . $namn, 'UTF-8', 'B');

$headers  = "From: {$nameHdr} <" . FROM_EMAIL . ">\r\n";
$headers .= "Reply-To: " . str_replace(["\r","\n"], '', $email) . "\r\n";
$headers .= "MIME-Version: 1.0\r\n";
$headers .= "Content-Type: text/plain; charset=UTF-8\r\n";
$headers .= "X-Mailer: GG-LeadForm/1.0\r\n";

/* =========================================================
 *  SKICKA
 *  ---------------------------------------------------------
 *  PHP:s mail() använder lokal sendmail / SMTP-relay. På de
 *  flesta shared-hosting-miljöer fungerar det direkt.
 *  För produktion rekommenderas PHPMailer eller Symfony
 *  Mailer med autentiserad SMTP så att SPF/DKIM/DMARC slår
 *  igenom korrekt.
 * ========================================================= */
$sent = @mail(TO_EMAIL, $subjHdr, $body, $headers, '-f' . FROM_EMAIL);

if (!$sent) {
    http_response_code(500);
    echo json_encode(['error' => 'Kunde inte skicka mejlet just nu. Försök igen senare.']);
    exit;
}

echo json_encode(['ok' => true]);
