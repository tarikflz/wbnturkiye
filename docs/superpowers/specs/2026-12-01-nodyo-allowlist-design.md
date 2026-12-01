# Nodyo erişimi: izinli liste + admin onayı

## Amaç
Nodyo'ya yalnızca WBN üyeleri girsin. Müşterinin Excel listesi (WBN_Birlesik_Liste.xlsx) ilk izinli liste olur; listede olmayan başvurular admin onayına düşer.

## Akış
- E-posta `nodyo_allowlist`'te ve `active` ise: mevcut giriş bağlantısı maili hemen gider.
- Değilse (yok veya inactive): üye kaydı `pending` olur, kişiye ekranda "başvurunuz alındı" mesajı gösterilir (mail yok), `notify.default`'a bildirim gider.
- Admin onaylarsa: e-posta allowlist'e `active` eklenir/aktifleştirilir, giriş bağlantısı maili gider. Reddederse `rejected` olur, mail yok. Karar bir kez verilir.
- `handle_nodyo_continue()` da allowlist'te active olmayanı geçirmez.

## Veri
- `nodyo_allowlist`: id, created_at, full_name, company, title, email (tekil), status (active/inactive), deleted_at, deleted_by.
- `nodyo_members.access_status` (pending/approved/rejected), decided_at, decided_by. Mevcut kayıtlar allowlist'te active ise approved, değilse pending.

## Admin
"Nodyo Erişimi" bölümü: Bekleyen başvurular (Onayla/Reddet) ve İzinli liste (arama, Active/Inactive/Tümü filtresi, ekle/düzenle, status değiştir, toplu e-posta yapıştırma).

## Import
`wbn_app/bin/import-nodyo-list.php`: CSV okur, "a / b" biçimindeki çoklu e-postaları ayrı satırlara açar, e-postasız satırları ayrı CSV'ye döker, önce özet basar, `--apply` ile yazar.

## Kapsam dışı
Düzenlenebilir onay maili, başvurana mail, Nodyo tarafında kullanıcı silme.
