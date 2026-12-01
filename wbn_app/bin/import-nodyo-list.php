<?php
// Müşterinin WBN üye listesini (CSV) Nodyo izinli listesine aktarır.
// Kullanım: php wbn_app/bin/import-nodyo-list.php liste.csv [--apply]
// Sütunlar: No, Adı Soyadı, Firma Adı, Unvan, E-Mail Adresi, ... (UTF-8, ilk satır başlık).
// "a@x.com / b@y.com" biçimindeki çoklu e-postalar ayrı satırlara açılır. E-postası olmayan satırlar
// <csv>.eposta-eksik.csv dosyasına yazılır. --apply olmadan yalnızca özet basar.

if (PHP_SAPI !== 'cli') {
    exit(1);
}
$csvPath = $argv[1] ?? '';
if (!is_file($csvPath)) {
    fwrite(STDERR, "Kullanım: php import-nodyo-list.php <liste.csv> [--apply]\n");
    exit(1);
}
$apply = in_array('--apply', $argv, true);

define('PUBLIC_DIR', dirname(__DIR__, 2) . '/public_html');
require dirname(__DIR__) . '/bootstrap.php';

$fh = fopen($csvPath, 'r');
fgetcsv($fh, 0, ',', '"', ''); // başlık
$todo = [];      // email => [name, company, title]
$missing = [];
$dupes = 0;
$invalid = 0;
while (($r = fgetcsv($fh, 0, ',', '"', '')) !== false) {
    [$no, $name, $company, $title, $emailCell] = array_pad($r, 5, '');
    $name = trim($name);
    if ($name === '') {
        continue;
    }
    $emails = [];
    foreach (preg_split('#[/;,\s]+#', mb_strtolower($emailCell), -1, PREG_SPLIT_NO_EMPTY) as $e) {
        if (filter_var($e, FILTER_VALIDATE_EMAIL)) {
            $emails[] = $e;
        } else {
            $invalid++;
        }
    }
    if (!$emails) {
        $missing[] = $r;
        continue;
    }
    foreach ($emails as $e) {
        if (isset($todo[$e])) {
            $dupes++;
            continue;
        }
        $todo[$e] = [mb_substr($name, 0, 64), mb_substr(trim($company), 0, 190), mb_substr(trim($title), 0, 190)];
    }
}
fclose($fh);

$existing = array_flip(db()->query('SELECT email FROM nodyo_allowlist')->fetchAll(PDO::FETCH_COLUMN));
$new = array_diff_key($todo, $existing);

if ($missing) {
    $out = fopen($csvPath . '.eposta-eksik.csv', 'w');
    foreach ($missing as $m) {
        fputcsv($out, $m, ',', '"', '');
    }
    fclose($out);
}
printf("Yazılacak: %d e-posta | listede zaten var: %d | CSV içinde tekrar: %d | geçersiz e-posta: %d | e-postası olmayan kişi: %d%s\n",
    count($new), count($todo) - count($new), $dupes, $invalid, count($missing),
    $missing ? " (bkz. $csvPath.eposta-eksik.csv)" : '');

if (!$apply) {
    echo "Kuru çalıştırma. Yazmak için --apply ekleyin.\n";
    exit(0);
}
foreach ($new as $email => [$name, $company, $title]) {
    db_insert('nodyo_allowlist', [
        'full_name' => $name, 'company' => $company, 'title' => $title,
        'email' => $email, 'status' => 'active', 'source' => 'import',
    ], 'NAL');
}
$n = db()->exec("UPDATE nodyo_members m JOIN nodyo_allowlist a ON a.email = m.email AND a.status = 'active' AND a.deleted_at IS NULL
    SET m.access_status = 'approved' WHERE m.access_status = 'pending'");
echo count($new) . " kişi eklendi, $n mevcut üye onaylandı.\n";
