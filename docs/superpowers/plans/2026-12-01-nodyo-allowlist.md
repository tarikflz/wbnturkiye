# Nodyo İzinli Liste Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Nodyo girişi yalnızca allowlist'teki aktif e-postalara açılsın; listede olmayanlar admin onayına düşsün.

**Architecture:** Yeni `nodyo_allowlist` tablosu + `nodyo_members.access_status`. `handle_nodyo_signup()` allowlist'e bakar; aktif değilse üyeyi `pending` bırakır. Admin onaylayınca e-posta allowlist'e eklenir ve giriş bağlantısı gönderilir. Mevcut `nodyo-admin.js` / `nodyoView` genişletilir.

**Tech Stack:** PHP 8.1 (framework yok), MariaDB, vanilla JS, Docker (`docker compose`).

**Spec:** `docs/superpowers/specs/2026-12-01-nodyo-allowlist-design.md`

## Global Constraints
- Tüm kullanıcıya görünen metin ve kod yorumları Türkçe; kullanıcıya görünen yerlerde "Nodyo" adı geçmez (sadece admin panelde serbest).
- Test paketi yok: doğrulama `curl /api/*` + SQL shell + tarayıcı. `config.docker.php` → `mail.transport='log'` (`wbn_app/storage/logs/mail.log`). Rate limit için `TRUNCATE rate_limits`.
- Soft delete: tüm sorgular `deleted_at IS NULL`. Admin POST/DELETE rotaları `require_admin(true)`.
- Admin'e giden her veri `esc()` ile basılır. Kayıt kimliği olarak `ref` kullanılır.
- Karar bir kez verilir (`decide_application` ile aynı kural); e-posta hatasında aynı karar tekrarlanabilir.
- Lint: `find public_html wbn_app/src wbn_app/templates wbn_app/bin -name '*.php' -exec php -l {} \;`

## Review Focus
- Büyük/küçük harf ve boşluklu e-posta (`Ayşe@X.com `) listedeki kayıtla eşleşmeli (her yerde `mb_strtolower(trim())`).
- Allowlist'te `inactive` olan kişi form doldurunca mail almaz, `pending` olur.
- Admin onayladıktan sonra aynı kişi tekrar formu doldurunca doğrudan mail alır (artık listede aktif).
- Daha önce verilmiş (eski) giriş bağlantısı, kişi inactive yapıldıysa `/danismanlik/continue`'da reddedilir.
- Reddedilmiş kişi yeniden başvurursa tekrar `pending` olur mu? Karar: hayır, `rejected` kalır ve yine aynı "başvurunuz alındı" mesajı döner (admin spam görmez).

---

### Task 1: Migration ve içe aktarma betiği

**Files:**
- Create: `wbn_app/migrations/007_nodyo_allowlist.sql`
- Create: `wbn_app/bin/import-nodyo-list.php`
- Modify: `README.md` (migration listesine 007 ekle, İngilizce mevcut stile uy), `CLAUDE.md` (Nodyo maddesi)

**Interfaces:**
- Produces: tablo `nodyo_allowlist(id, ref UNIQUE 'NAL-YYYY-NNN', created_at, full_name, company, title, email UNIQUE, status ENUM('active','inactive') DEFAULT 'active', source VARCHAR(20) 'import'|'manual'|'approval', deleted_at, deleted_by)`; `nodyo_members` yeni sütunlar `access_status ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending'`, `decided_at DATETIME NULL`, `decided_by VARCHAR(60) NULL`.
- Migration sonunda: allowlist boş olduğundan mevcut üyeler `pending` kalır (kasıtlı; import sonrası `UPDATE nodyo_members m JOIN nodyo_allowlist a ON a.email=m.email SET m.access_status='approved'` import betiği `--apply` içinde çalıştırır).

- [ ] **Step 1:** Migration'ı yaz; `docker compose exec -T db mariadb -u wbn -pwbn_local_pw wbn_local < wbn_app/migrations/007_nodyo_allowlist.sql` çalıştır, `SHOW CREATE TABLE nodyo_allowlist` ile doğrula.
- [ ] **Step 2:** `import-nodyo-list.php <csv> [--apply]`: sütunlar `No,Adı Soyadı,Firma Adı,Unvan,E-Mail Adresi,...` (UTF-8 CSV). E-posta hücresini `/` ve `;` ile böl, `trim+lower`, `filter_var(FILTER_VALIDATE_EMAIL)` geçmeyenleri at, tekrarları (CSV içinde ve DB'de) atla. E-postası olmayan satırları `<csv>.eposta-eksik.csv`'ye yaz. `--apply`'sız yalnızca özet bas ("yazılacak N, eposta eksik M, tekrar K"). `--apply`: `db_insert('nodyo_allowlist', …, 'NAL')` ile `source='import'`, sonra mevcut `nodyo_members` kayıtlarından allowlist'tekileri `approved` yap.
- [ ] **Step 3:** Excel'i stdlib ile CSV'ye çevir (scratchpad'de tek seferlik betik, repo'ya girmez), `docker compose exec web php wbn_app/bin/import-nodyo-list.php /path.csv` ile kuru çalıştır. Beklenen: ~240 e-posta satırı kaynaklı kişi, 48 e-posta eksik, `aysegul@elekse.com` tekrarı atlanır. Sonra `--apply`; `SELECT COUNT(*), status FROM nodyo_allowlist GROUP BY status` ile doğrula; ikinci `--apply` hiçbir şey eklememeli.
- [ ] **Step 4:** Commit: `feat: Nodyo izinli liste tablosu ve içe aktarma betiği`.

### Task 2: Kayıt kapısı ve admin kararı (backend)

**Files:**
- Modify: `wbn_app/src/nodyo.php` (`handle_nodyo_signup`, `handle_nodyo_continue`; yeni fonksiyonlar)
- Modify: `wbn_app/src/admin.php` (`list_nodyo_members` yeni alanlar, `list_nodyo_allowlist`, `soft_delete_record` eşlemesine `nodyo-allowlist`)
- Modify: `public_html/api/index.php` (rotalar)

**Interfaces:**
- Produces (nodyo.php):
  - `nodyo_email_allowed(string $email): bool` — allowlist'te `status='active' AND deleted_at IS NULL`.
  - `nodyo_send_login_link(int $memberId, string $email, string $name): void` — mevcut token+mail bloğu buraya taşınır (3/saat limiti dahil).
  - `decide_nodyo_member(string $ref, string $decision): array` (`approved|rejected`) — `['id','access_status','decided_at','decided_by','email_status']` döner. `approved`: allowlist'te yoksa `source='approval'` ile ekler, varsa `status='active'` yapar; `nodyo_members.access_status='approved'`, giriş bağlantısı gönderilir. Daha önce karar verilmişse 409 (mail hatası tekrarı hariç — bunun için `email_status` sütunu eklemek yerine karar zaten `approved` ise ve token hiç üretilmemişse tekrar gönderime izin verme; basit tut: ikinci karar 409).
  - `save_nodyo_allowlist_entry(?string $ref, array $input): array`, `list_nodyo_allowlist(): array` (alanlar: `id`=ref, `full_name`, `company`, `title`, `email`, `status`, `source`, `created_at`).
- Signup davranışı: allowlist'te aktifse mevcut akış (`access_status` → `approved`, mail). Değilse: üye `pending` (reddedilmişse `rejected` kalır), mail yok, `notify.default`'a "Yeni Nodyo Erişim Başvurusu" tablo maili (yalnız ilk kez pending olduğunda), yanıt mesajı: `Başvurunuz alındı. Üyeliğiniz doğrulandığında giriş bağlantısı e-posta adresinize gönderilecektir.`
- Continue: member `access_status!='approved'` veya e-posta allowlist'te aktif değilse 403 `Bu hesap için erişim izni bulunmuyor.` (token tüketilmeden önce kontrol edilir ya da tüketim geri alınır; mevcut try/catch geri alma yolunu kullan).
- Rotalar: `GET /nodyo-allowlist` (`admin_list`), `POST /nodyo-allowlist` (create, `require_admin(true)`), `PUT /nodyo-allowlist/{ref}` (alan + status güncelle), `DELETE` regex'ine `nodyo-allowlist` eklenir, `POST /nodyo-members/{ref}/(approve|reject)` → `decide_nodyo_member`. Allowlist ref regex'i `[A-Z0-9-]+` mevcut desenle uyumlu.
- Doğrulama kuralları (`validate`): `full_name` required max:64, `email` required email max:190 (kaydetmeden önce `mb_strtolower(trim())`), `company`/`title` max:190, `status` in:active,inactive.

- [ ] **Step 1:** `nodyo_email_allowed` + `nodyo_send_login_link` çıkar, signup'ı yeni davranışa çevir. Doğrula (Docker, `TRUNCATE rate_limits`): (a) allowlist'te aktif e-posta `POST /api/danismanlik/signup` → `mail.log`'da giriş bağlantısı; (b) listede olmayan e-posta → mail.log'da yalnızca `notify.default` bildirimi, yanıt metni yukarıdaki; (c) `Büyük@Harf.COM ` biçimi eşleşir; (d) inactive yapılmış e-posta → `pending`.
- [ ] **Step 2:** `decide_nodyo_member` + allowlist CRUD + rotalar + `list_nodyo_members` (alanlar `access_status`, `decided_at`, `decided_by` eklenir). curl ile: onay → allowlist'te `source='approval'` satırı + giriş maili; ikinci onay → 409; red → mail yok.
- [ ] **Step 3:** `handle_nodyo_continue` kontrolü; doğrula: kişiyi `inactive` yapıp önceden üretilmiş token ile `POST /api/danismanlik/continue` → 403; tekrar `active` → token geçerliyse devam eder (Nodyo API çağrısına kadar gelir).
- [ ] **Step 4:** Lint komutu, commit: `feat: Nodyo girişi izinli listeye bağlandı, listede olmayanlar admin onayına düşüyor`.

### Task 3: Admin panel arayüzü

**Files:**
- Modify: `public_html/yonetim/index.php` (`nodyoView` bölümü, ~satır 559-585; sekme etiketi), `public_html/yonetim/assets/nodyo-admin.js`, `public_html/yonetim/assets/admin.css` (yalnızca gerekirse rozet/sekme stili)

**Interfaces:**
- Consumes: Task 2 rotaları ve alan adları.
- Produces: `nodyoView` içinde iki sekme: **Başvurular** (access_status pending/rejected/approved filtreli, pending'de Onayla/Reddet butonları, `nodyoCount` rozeti = bekleyen sayısı) ve **İzinli Liste** (arama, durum filtresi Active/Inactive/Tümü, "Kişi ekle" formu, satırda Düzenle ve Aktif/Pasif geçişi, Sil, "Toplu ekle" textarea'sı: her satır `Ad Soyad, e-posta[, firma[, unvan]]`).

- [ ] **Step 1:** Mevcut üye tablosuna `Erişim` sütunu + Onayla/Reddet; onay/red `confirm()` ile, sonuç toast. Başlık "Nodyo Erişimi".
- [ ] **Step 2:** İzinli Liste sekmesi (liste, filtre, ekle/düzenle, aktif/pasif, sil, toplu ekle — toplu ekleme tek tek `POST /nodyo-allowlist` çağrısı yapar ve eklenen/atlanan sayısını gösterir). Tüm kullanıcı verisi `esc()`'ten geçer.
- [ ] **Step 3:** Tarayıcıda doğrula (`http://localhost:8080/yonetim/`, `create-admin.php` ile kullanıcı): bekleyen başvuruyu onayla → mail.log'da bağlantı, kişi İzinli Liste'de aktif görünür; kişiyi Pasif yap → filtre Inactive'de görünür; toplu ekle 3 satır (biri geçersiz e-posta) → 2 eklendi 1 atlandı mesajı.
- [ ] **Step 4:** Lint, commit: `feat: admin panelde Nodyo erişim başvuruları ve izinli liste yönetimi`.

---
Self-review: spec'teki akış (T2), veri (T1), admin (T3), import (T1), kapsam dışı maddeler plana alınmadı. İsimler (`nodyo_email_allowed`, `decide_nodyo_member`, `nodyo-allowlist`, `access_status`) görevler arasında tutarlı.
