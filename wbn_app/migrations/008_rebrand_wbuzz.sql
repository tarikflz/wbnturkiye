-- Mevcut veritabanındaki etkinlik ve kaydedilmiş e-posta şablonlarında "WBN Türkiye" / "WBN" -> "WBUZZ NETWORK" dönüşümü.
-- Mevcut canlı veritabanında (phpMyAdmin > İçe Aktar veya SQL) bir kez çalıştırın.

UPDATE events
SET
  title = REPLACE(REPLACE(title, 'WBN Türkiye', 'WBUZZ NETWORK'), 'WBN CONNECT', 'WBUZZ NETWORK CONNECT'),
  partners = REPLACE(partners, 'WBN Türkiye', 'WBUZZ NETWORK'),
  price_text = REPLACE(REPLACE(price_text, 'WBN Türkiye', 'WBUZZ NETWORK'), 'WBN üyelerine', 'WBUZZ NETWORK üyelerine'),
  summary = REPLACE(summary, 'WBN Türkiye', 'WBUZZ NETWORK');

UPDATE mail_templates
SET content = REPLACE(
  REPLACE(
    REPLACE(
      REPLACE(content, 'WBN Türkiye''ye', 'WBUZZ NETWORK''e'),
      'WBN Türkiye’ye', 'WBUZZ NETWORK’e'
    ),
    'WBN Türkiye''nin', 'WBUZZ NETWORK''ün'
  ),
  'WBN Türkiye', 'WBUZZ NETWORK'
);
