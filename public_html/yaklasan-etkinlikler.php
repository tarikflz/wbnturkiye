<?php
require __DIR__ . '/_app.php';

// Etkinlik kartları veritabanından gelir; yönetim panelinden (Etkinlikler) eklenir ve kaldırılır.
$events = public_events();

layout_start([
  'title' => 'WBUZZ NETWORK | Yaklaşan Etkinlikler',
  'description' => 'WBUZZ NETWORK yaklaşan etkinlikler: NEXT ME kariyer dönüşüm programı ve WBUZZ NETWORK CONNECT | FUTURE IN ACTION.',
  'css' => ['pages/etkinlik'],
  'active' => 'yaklasan-etkinlikler',
]);
?>
<main id="main" class="event-page" tabindex="-1">
  <div class="container event-list">
<?php if (!$events): ?>
    <p class="event-empty">Şu an planlanmış bir etkinlik bulunmuyor. Yeni etkinlikler için bizi takip edin.</p>
<?php endif; ?>
<?php foreach ($events as $ev): ?>
    <article class="event-card">
      <div class="event-intro">
        <h2 class="event-title"><?= e($ev['title']) ?><?php if ($ev['title_accent'] !== ''): ?> <span><?= e($ev['title_accent']) ?></span><?php endif; ?></h2>
<?php if ($ev['subtitle'] !== ''): ?>
        <p class="event-subtitle"><?= e($ev['subtitle']) ?></p>
<?php endif; ?>
<?php if ($ev['register_url'] !== ''): ?>
        <a class="event-register" href="<?= e($ev['register_url']) ?>" target="_blank" rel="noopener noreferrer">Kayıt Ol</a>
<?php endif; ?>
      </div>

      <div class="event-details">
        <p class="event-date"><time datetime="<?= e($ev['event_date']) ?>"><?= event_rich($ev['date_text']) ?></time></p>
<?php if ($ev['location_text'] !== ''): ?>
        <p class="event-location"><?= event_rich($ev['location_text']) ?></p>
<?php endif; ?>
<?php if (trim((string) $ev['summary']) !== ''): ?>
        <p class="event-summary"><?= event_rich($ev['summary']) ?></p>
<?php endif; ?>
<?php $program = decode_list($ev['program']); if ($program): ?>
        <h3 class="event-program-title">Program</h3>
        <ul class="event-program">
<?php foreach ($program as $s): ?>
          <li class="event-session<?= ($s['time'] ?? '') === '' ? ' event-session--bare' : '' ?>">
<?php if (($s['time'] ?? '') !== ''): ?>
            <span class="event-session-time"><?= e($s['time']) ?></span>
<?php endif; ?>
            <div>
              <h4 class="event-session-title"><?= e($s['title']) ?></h4>
<?php if (($s['speaker'] ?? '') !== ''): ?>
              <p class="event-speaker"><?= e($s['speaker']) ?></p>
<?php endif; ?>
            </div>
          </li>
<?php endforeach; ?>
        </ul>
<?php endif; ?>
<?php if ($ev['partners'] !== ''): ?>
        <p class="event-partners"><?= e($ev['partners']) ?></p>
<?php endif; ?>
<?php if ($ev['price_text'] !== ''): ?>
        <p class="event-price"><?= event_rich($ev['price_text']) ?></p>
<?php endif; ?>
      </div>
    </article>
<?php endforeach; ?>
  </div>
</main>
<?php layout_end(); ?>
