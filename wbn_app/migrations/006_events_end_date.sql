-- Etkinlikler: isteğe bağlı bitiş tarihi. Etkinlik, bitiş tarihi (yoksa etkinlik tarihi) geçince
-- "Yaklaşan Etkinlikler"den "Geçmiş Etkinlikler" sayfasına geçer. Bir kez çalıştırın (005'ten sonra).

ALTER TABLE events ADD COLUMN end_date DATE NULL AFTER event_date;

-- NEXT ME 8 hafta sürüyor (1 Aralık 2026 + 8 hafta); panelden değiştirilebilir.
UPDATE events SET end_date = '2027-01-26' WHERE ref = 'EVT-2026-001';
