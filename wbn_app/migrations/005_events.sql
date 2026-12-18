-- Yönetim panelinden eklenen/kaldırılan "Yaklaşan Etkinlikler" kartları.
-- Mevcut veritabanında bir kez çalıştırın (phpMyAdmin > İçe Aktar). Yeni kurulumda 001'den sonra çalıştırın.

CREATE TABLE IF NOT EXISTS events (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  ref VARCHAR(32) NULL UNIQUE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  event_date DATE NOT NULL,              -- sıralama için; sayfada erken tarih üstte görünür
  title VARCHAR(150) NOT NULL,           -- "NEXT ME |" gibi başlığın ilk kısmı
  title_accent VARCHAR(190) NOT NULL DEFAULT '',  -- ikinci satır (mor renkli)
  subtitle VARCHAR(190) NOT NULL DEFAULT '',
  date_text VARCHAR(190) NOT NULL DEFAULT '',     -- ör. "10 Aralık 2026 | 16.00–20.00"
  location_text VARCHAR(250) NOT NULL DEFAULT '',
  summary TEXT NULL,
  program MEDIUMTEXT NULL,               -- JSON: [{time, title, speaker}]
  partners VARCHAR(250) NOT NULL DEFAULT '',
  price_text VARCHAR(500) NOT NULL DEFAULT '',
  register_url VARCHAR(300) NOT NULL DEFAULT '',
  created_by VARCHAR(60) NULL,
  deleted_at DATETIME NULL,
  deleted_by VARCHAR(60) NULL,
  INDEX idx_events_date (event_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Mevcut iki etkinlik (NEXT ME üstte, WBUZZ NETWORK CONNECT altta; tarih sırasına göre).
INSERT INTO events (ref, event_date, title, title_accent, subtitle, date_text, location_text, summary, program, partners, price_text, register_url)
VALUES
('EVT-2026-001', '2026-12-01', 'NEXT ME |', 'ONE CAREER. MANY POSSIBILITIES.', 'Kariyer Dönüşüm Programı',
 'Program Başlangıç Tarihi · 1 Aralık 2026', '**Süre** · 8 hafta',
 '**NEXT ME** – Deneyimli liderler ve profesyoneller için kariyer dönüşümü programı. Bir sonraki kariyeriniz ne?',
 '[{"time":"","title":"Kişisel kariyer haritanı çıkarma ve kariyer planlama","speaker":""},{"time":"","title":"Global kariyer olanakları","speaker":""},{"time":"","title":"Ross Hindy ile Magnet & Hook çalışması – Doğru fırsatları kendinize çekme sanatı","speaker":""},{"time":"","title":"Kişisel Business Canvas oluşturma, kişisel marka ve iletişim çalışması","speaker":""},{"time":"","title":"Birebir executive coaching","speaker":""}]',
 'Academy Lab & Benson & Partners Türkiye.',
 '**Ücret** · WBUZZ NETWORK üyelerine özel **55.000 TL + KDV.** Kredi kartına 2 taksit imkânı.',
 'https://forms.gle/qeiVNq4sV7VcVEJNA'),
('EVT-2026-002', '2026-12-10', 'WBUZZ NETWORK CONNECT |', 'FUTURE IN ACTION', 'Yapay Zekâ ve Sürdürülebilirlik',
 '10 Aralık 2026 | 16.00–20.00', 'Mutfak Sanatları Akademisi (MSA) – Kampüs Maslak İstanbul', NULL,
 '[{"time":"16.00–16.45","title":"Yapay Zekâ ile Geleceği Anlamak","speaker":"Dr. Erinç Albey · Özyeğin Üniversitesi Yapay Zekâ ve Veri Mühendisliği Bölümü Öğretim Üyesi"},{"time":"17.00–19.30","title":"Sürdürülebilir Mutfak Atölyesi","speaker":""},{"time":"19.30–20.00","title":"Networking – Lezzetleri Birlikte Keşfediyoruz","speaker":""}]',
 'WBUZZ NETWORK | MetropolCard İş Birliği', '',
 'https://forms.gle/DjUq5YQgLLmweens6');
