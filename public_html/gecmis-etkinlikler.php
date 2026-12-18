<?php
require __DIR__ . '/_app.php';

// Tarihi geçen etkinlikler yönetim panelindeki kayıtlardan otomatik gelir (en yeni üstte).
$events = past_events();

layout_start([
  'title' => 'WBUZZ NETWORK | Geçmiş Etkinlikler',
  'description' => 'WBUZZ NETWORK tarafından gerçekleştirilen geçmiş etkinlikler.',
  'css' => ['pages/etkinlik'],
  'active' => 'gecmis-etkinlikler',
]);
?>
<main id="main" class="event-page" tabindex="-1">
  <div class="container event-list">
    <h1 class="past-heading">Geçmiş Etkinlikler</h1>
<?php if (!$events): ?>
    <p class="event-empty">Henüz geçmiş etkinlik bulunmuyor.</p>
<?php endif; ?>
<?php foreach ($events as $ev):
  $d = new DateTime($ev['event_date']);
  $months = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
?>
    <article class="past-item">
      <time class="past-date" datetime="<?= e($ev['event_date']) ?>">
        <strong><?= $d->format('j') ?></strong>
        <span><?= e($months[(int) $d->format('n') - 1]) ?></span>
        <small><?= $d->format('Y') ?></small>
      </time>
      <div class="past-body">
        <h2 class="past-title"><?= e($ev['title']) ?><?php if ($ev['title_accent'] !== ''): ?> <span><?= e($ev['title_accent']) ?></span><?php endif; ?></h2>
<?php if ($ev['subtitle'] !== ''): ?>
        <p class="past-subtitle"><?= e($ev['subtitle']) ?></p>
<?php endif; ?>
        <p class="past-meta"><?= event_rich($ev['date_text']) ?><?= $ev['location_text'] !== '' ? ' · ' . event_rich($ev['location_text']) : '' ?></p>
<?php if ($ev['partners'] !== ''): ?>
        <p class="past-partners"><?= e($ev['partners']) ?></p>
<?php endif; ?>
      </div>
    </article>
<?php endforeach; ?>
  </div>
</main>
<?php layout_end(); ?>
