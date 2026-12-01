-- Nodyo erişimi: yalnızca izinli listedeki (WBN üyesi) e-postalar giriş bağlantısı alır.
-- Listede olmayanlar nodyo_members'ta "pending" kalır ve yönetim panelinden onaylanır/reddedilir.
-- Mevcut veritabanında bir kez çalıştırın (phpMyAdmin > İçe Aktar).

CREATE TABLE IF NOT EXISTS nodyo_allowlist (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  ref VARCHAR(32) NULL UNIQUE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  full_name VARCHAR(64) NOT NULL,
  company VARCHAR(190) NOT NULL DEFAULT '',
  title VARCHAR(190) NOT NULL DEFAULT '',
  email VARCHAR(190) NOT NULL UNIQUE,
  status ENUM('active','inactive') NOT NULL DEFAULT 'active',
  source VARCHAR(20) NOT NULL DEFAULT 'manual',   -- import | manual | approval
  deleted_at DATETIME NULL,
  deleted_by VARCHAR(60) NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Başvuru/erişim kararı. Mevcut kayıtlar "pending" olur; import-nodyo-list.php --apply listedekileri "approved" yapar.
ALTER TABLE nodyo_members
  ADD COLUMN access_status ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending' AFTER kvkk,
  ADD COLUMN decided_at DATETIME NULL AFTER access_status,
  ADD COLUMN decided_by VARCHAR(60) NULL AFTER decided_at;
