# WBUZZ NETWORK website

Pure PHP 8.1+ and MySQL site for WBUZZ NETWORK (wbuzznetwork.com), built from the HTML pages the customer delivered (kept unchanged in `original/`). There is no framework; the only dependency is PHPMailer, which is committed in `wbn_app/vendor/`, so the server doesn't need Composer.

## Layout

```
public_html/   → upload to ~/public_html/wbuzznetwork.com (web root)
wbn_app/       → upload to ~/wbn_app (in home root, OUTSIDE public_html)
original/      → customer's original HTML files (reference only, do not upload)
dev-router.php → local development only (do not upload)
```

`public_html/_app.php` automatically resolves `../wbn_app` (Docker / top-level folder) or `../../wbn_app` (cPanel `~/public_html/wbuzznetwork.com`), and every page, the API and the admin panel load the app through it.

## Local development (Docker)

```bash
docker compose up -d --build        # site: http://localhost:8080, MariaDB: localhost:3307
docker compose exec web php wbn_app/bin/create-admin.php admin --apply   # asks for a password; admin panel at /yonetim/
docker compose down                 # stop (add -v to also wipe the database)
```

The database is created from `wbn_app/migrations/*.sql` on first start. Settings come from `wbn_app/config.docker.php` (selected by the `WBN_CONFIG` variable; emails go to `wbn_app/storage/logs/mail.log`). Code is bind-mounted, so no rebuild is needed after edits. Apache runs the real `.htaccess`, so `dev-router.php` is not used. The init scripts only run on an empty database: after pulling a new migration, import it into the running container, e.g. `docker compose exec -T db mariadb -u wbn -pwbn_local_pw wbn_local < wbn_app/migrations/005_events.sql`. Run `docker compose exec -T db mariadb -u wbn -pwbn_local_pw wbn_local` for a SQL shell.

## Deploying to cPanel

1. **PHP:** cPanel → *Select PHP Version* → 8.1 or newer, with `pdo_mysql`, `fileinfo` and `mbstring` enabled.
2. **Database:** cPanel → *MySQL Databases* → create a database and user and grant all privileges. Then phpMyAdmin → select the database → *Import* → `wbn_app/migrations/001_schema.sql`. Then import `wbn_app/migrations/002_soft_delete.sql` (adds `deleted_at`/`deleted_by` columns used by the admin panel's delete button; run once). Then import `wbn_app/migrations/003_nodyo.sql` (Nodyo members and sign-in tokens) and `wbn_app/migrations/004_mail_templates.sql` (admin-edited approval/rejection email templates). Then import `wbn_app/migrations/005_events.sql` (the "Yaklaşan Etkinlikler" cards, managed from the admin panel's *Etkinlikler* section; it also seeds NEXT ME and WBN CONNECT). Then import `wbn_app/migrations/006_events_end_date.sql` and `wbn_app/migrations/007_nodyo_allowlist.sql` (the Nodyo allowlist and application status; after importing it run `php wbn_app/bin/import-nodyo-list.php <csv>` once, see *Nodyo integration*).
3. **Upload** `public_html/*` (including `.htaccess`) into `~/public_html` and `wbn_app/` to `~/wbn_app`. You can use cPanel *Git Version Control* or FTP.
4. **Config:** copy `~/wbn_app/config.example.php` to `~/wbn_app/config.php` and fill in:
   - `db.*`: the database from step 2 (cPanel prefixes the names, e.g. `cpuser_wbn`).
   - `mail.password`: a Google **App Password** for wbnturkiye@gmail.com. The account needs 2-step verification: Google Account → Security → App passwords.
   - Keep `app.env = production` and `mail.transport = smtp`.
5. **Writable folders:** `~/wbn_app/storage/receipts` and `~/wbn_app/storage/logs` must be writable by PHP (755 is usually enough on cPanel).
6. **Admin user:** run `php wbn_app/bin/create-admin.php <username>` on your own computer, enter a password (12+ characters), and run the printed `INSERT` in phpMyAdmin → *SQL*.
7. **HTTPS:** cPanel → *SSL/TLS Status* → run AutoSSL. `.htaccess` redirects HTTP to HTTPS.
8. **Remove the old files:** delete the uploaded `*.html` files from `public_html`. Their old URLs already 301-redirect to the new pages.
9. **Test email:** submit the contact form on the home page and check that both Gmail inboxes receive it. If nothing arrives, check `~/wbn_app/storage/logs/php-error.log`. Some shared hosts block outgoing SMTP on port 587; in that case, ask the host to allow it, or create a cPanel mailbox and use its SMTP settings.

## Pages and forms

| URL | Form → table → admin section |
|---|---|
| `/` | Contact form → `contact_messages` (emailed only, not shown in admin) |
| `/hakkimizda`, `/kimler-katilabilir`, `/kvkk` | Content pages |
| `/uyelik-basvurusu` | → `applications` → *Yeni Üye Başvuruları* (approve/reject sends an email) |
| `/uye-bilgi-guncelleme` | → `member_updates` → *Üye Bilgi Güncellemeleri* |
| `/kurumsal-uyelik` | → `corporate_applications` → *Kurumsal Üye Başvuruları* (approve/reject sends an email) |
| `/dekont-gonder` | → `receipts` → *Dekontlar*. Hidden page: not linked anywhere, `noindex`, reached only from approval emails |
| `/yonetim/` | Admin panel (username and password login) |

Every form notifies the addresses in `config.php` → `notify.default` (wbnturkiye@gmail.com, wbuzznetwork@gmail.com). Receipts go to `notify.receipts` (those two plus tulin.cakmak@novaformdan.com), with the file attached.

## Nodyo integration

`/danismanlik` (shown to users as WBN's own "Uzman Danışmanlığı" service; Nodyo is never named on the public pages) collects name + email, then emails a single-use link (30 min) to `/danismanlik-giris`. The button there calls `POST /api/danismanlik/continue`, which creates (or looks up) the user via Nodyo `POST /users`, then `POST /users/{id}/sso` and redirects the browser to the returned `redirect_url`. Email verification is required because `POST /users` returns the existing user for a known email. Code: `wbn_app/src/nodyo.php`. Access is limited to an allowlist (`nodyo_allowlist`, `status` active/inactive): a listed active email gets the link at once; any other email is saved in `nodyo_members` as `pending` (no email to the person, a notice goes to `notify.default`) and the admin approves it (adds the email to the allowlist and sends the link) or rejects it in the panel. `/danismanlik/continue` re-checks the allowlist, so deactivating someone also kills old links. Load the customer's member list once with `php wbn_app/bin/import-nodyo-list.php list.csv [--apply]` (CSV columns: No, Adı Soyadı, Firma, Unvan, E-Mail; `a / b` cells become two entries; rows without an email go to `<csv>.eposta-eksik.csv`; keep these files out of git). Admin: *Nodyo Erişimi* tab (Başvurular + İzinli Liste); *Nodyo Görüşmeleri* is a placeholder until Nodyo provides a meetings API.

Configure `nodyo` in `wbn_app/config.php` (never commit it): `base_url` (always `https://partner.nodyo.co/v1`; the dev key's results show up on the partnerstaging.nodyo.co site, the prod key's on nodyo.co) and `api_key`. `access_client_id` / `access_client_secret` are optional Cloudflare Access service-token headers and normally stay empty.

## Deploy with a zip (no Git on the server)

`./scripts/build-deploy-zip.sh` lints the PHP files and writes `dist/wbn-deploy-<date>.zip` containing `public_html/wbuzznetwork.com/` (web root) and `wbn_app/`. Upload it to the server's home directory and run `cd ~ && unzip -o wbn-deploy-*.zip`. The zip never contains `config.php` or `storage/`, so `unzip -o` cannot overwrite the server's settings, receipts or logs. Files deleted from the project are not removed from the server, and new SQL files in `wbn_app/migrations/` still have to be imported by hand. Override the folder names with `WEB_DIR` / `APP_DIR` if they differ.
