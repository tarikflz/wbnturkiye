<?php
declare(strict_types=1);

// "Yaklaşan Etkinlikler" sayfasındaki etkinlik kartları. Yönetim panelinden eklenir, düzenlenir ve kaldırılır (soft delete).
// Program metni satır satır yazılır: "saat | başlık | konuşmacı" (saat ve konuşmacı boş olabilir; tek parça = yalnızca başlık).

/** Program satırlarını (textarea) [{time, title, speaker}] dizisine çevirir. */
function parse_event_program(string $text): array
{
    $items = [];
    foreach (preg_split('/\R/u', $text) ?: [] as $line) {
        $line = trim($line);
        if ($line === '') {
            continue;
        }
        $parts = array_map('trim', explode('|', $line, 3));
        $item = match (count($parts)) {
            1 => ['time' => '', 'title' => $parts[0], 'speaker' => ''],
            2 => ['time' => $parts[0], 'title' => $parts[1], 'speaker' => ''],
            default => ['time' => $parts[0], 'title' => $parts[1], 'speaker' => $parts[2]],
        };
        if ($item['title'] === '') {
            continue;
        }
        $items[] = $item;
    }
    return array_slice($items, 0, 30);
}

function event_program_to_text(?string $json): string
{
    $lines = [];
    foreach (decode_list($json) as $i) {
        $line = ($i['time'] ?? '') . ' | ' . ($i['title'] ?? '') . (($i['speaker'] ?? '') !== '' ? ' | ' . $i['speaker'] : '');
        $lines[] = ($i['time'] ?? '') === '' && ($i['speaker'] ?? '') === '' ? (string) $i['title'] : $line;
    }
    return implode("\n", $lines);
}

/** Sayfada kullanılan basit biçim: HTML kaçışlanır, **kalın** işaretli kısımlar <strong> olur. */
function event_rich(string $text): string
{
    return (string) preg_replace('/\*\*(.+?)\*\*/su', '<strong>$1</strong>', e($text));
}

/** Etkinlik, bitiş tarihi (yoksa etkinlik tarihi) bugünden önceyse geçmiştir. */
const EVENT_END_SQL = 'COALESCE(end_date, event_date)';

/** Yaklaşan etkinlikler: tarihe göre, erken olan üstte. */
function public_events(): array
{
    return db()->query('SELECT * FROM events WHERE deleted_at IS NULL AND ' . EVENT_END_SQL . ' >= CURDATE() ORDER BY event_date ASC, id ASC')->fetchAll();
}

/** Geçmiş etkinlikler: en yakın zamanlı olan üstte. */
function past_events(): array
{
    return db()->query('SELECT * FROM events WHERE deleted_at IS NULL AND ' . EVENT_END_SQL . ' < CURDATE() ORDER BY event_date DESC, id DESC')->fetchAll();
}

function list_events(): array
{
    return array_map(fn ($r) => [
        'id' => $r['ref'],
        'created_at' => iso_date($r['created_at']),
        'event_date' => $r['event_date'],
        'end_date' => $r['end_date'],
        'is_past' => ($r['end_date'] ?? $r['event_date']) < date('Y-m-d'),
        'title' => $r['title'],
        'title_accent' => $r['title_accent'],
        'subtitle' => $r['subtitle'],
        'date_text' => $r['date_text'],
        'location_text' => $r['location_text'],
        'summary' => (string) $r['summary'],
        'program_text' => event_program_to_text($r['program']),
        'partners' => $r['partners'],
        'price_text' => $r['price_text'],
        'register_url' => $r['register_url'],
    ], db()->query('SELECT * FROM events WHERE deleted_at IS NULL ORDER BY event_date ASC, id ASC')->fetchAll());
}

function event_rules(): array
{
    return [
        'event_date' => ['required', 'max:10'],
        'end_date' => ['max:10'],
        'title' => ['required', 'max:150'],
        'title_accent' => ['max:190'],
        'subtitle' => ['max:190'],
        'date_text' => ['required', 'max:190'],
        'location_text' => ['max:250'],
        'summary' => ['max:2000'],
        'program_text' => ['max:6000'],
        'partners' => ['max:250'],
        'price_text' => ['max:500'],
        'register_url' => ['url', 'max:300'],
    ];
}

function event_row(array $input): array
{
    $d = validate($input, event_rules());
    foreach (['event_date' => true, 'end_date' => false] as $field => $required) {
        if (!$required && $d[$field] === '') {
            continue;
        }
        $date = DateTime::createFromFormat('!Y-m-d', $d[$field]);
        if (!$date || $date->format('Y-m-d') !== $d[$field]) {
            throw new HttpError(422, 'Lütfen geçerli bir tarih seçin.', [$field => 'Geçerli bir tarih seçin.']);
        }
    }
    if ($d['end_date'] !== '' && $d['end_date'] < $d['event_date']) {
        throw new HttpError(422, 'Bitiş tarihi başlangıçtan önce olamaz.', ['end_date' => 'Başlangıç tarihinden önce olamaz.']);
    }
    return [
        'event_date' => $d['event_date'],
        'end_date' => $d['end_date'] !== '' ? $d['end_date'] : null,
        'title' => $d['title'],
        'title_accent' => $d['title_accent'],
        'subtitle' => $d['subtitle'],
        'date_text' => $d['date_text'],
        'location_text' => $d['location_text'],
        'summary' => $d['summary'],
        'program' => json_encode(parse_event_program((string) ($input['program_text'] ?? '')), JSON_UNESCAPED_UNICODE),
        'partners' => $d['partners'],
        'price_text' => $d['price_text'],
        'register_url' => $d['register_url'],
    ];
}

function create_event(array $input): array
{
    [, $ref] = db_insert('events', event_row($input) + ['created_by' => current_admin()], 'EVT');
    return ['ok' => true, 'id' => $ref];
}

function update_event(string $ref, array $input): array
{
    $row = event_row($input);
    $set = implode(', ', array_map(fn ($c) => "$c = :$c", array_keys($row)));
    $stmt = db()->prepare("UPDATE events SET $set WHERE ref = :_ref AND deleted_at IS NULL");
    $stmt->execute($row + ['_ref' => $ref]);
    // rowCount değişmeyen satırda 0 döner; var olup olmadığına ayrıca bakılır.
    $exists = db()->prepare('SELECT 1 FROM events WHERE ref = ? AND deleted_at IS NULL');
    $exists->execute([$ref]);
    if (!$exists->fetchColumn()) {
        throw new HttpError(404, 'Etkinlik bulunamadı.');
    }
    return ['ok' => true, 'id' => $ref];
}
