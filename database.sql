CREATE DATABASE IF NOT EXISTS usulloka_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE usulloka_db;

CREATE TABLE IF NOT EXISTS users (
    id_user INT AUTO_INCREMENT PRIMARY KEY,
    nama VARCHAR(100) NOT NULL,
    username VARCHAR(50) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('organisasi', 'pembina', 'kemahasiswaan') NOT NULL,
    nama_organisasi VARCHAR(100) DEFAULT NULL,
    no_hp VARCHAR(30) DEFAULT NULL,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    must_change_password TINYINT(1) NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS template_dokumen (
    id_template INT AUTO_INCREMENT PRIMARY KEY,
    id_user INT NOT NULL,
    jenis_dokumen ENUM('Proposal', 'LPJ') NOT NULL,
    judul_template VARCHAR(150) NOT NULL,
    file_path VARCHAR(255) NOT NULL,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (id_user) REFERENCES users(id_user) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS pengajuan_kegiatan (
    id_pengajuan INT AUTO_INCREMENT PRIMARY KEY,
    id_user INT NOT NULL,
    nama_kegiatan VARCHAR(150) NOT NULL,
    tanggal_kegiatan DATE NOT NULL,
    kategori_kegiatan VARCHAR(80) NOT NULL DEFAULT '',
    lokasi_kegiatan VARCHAR(200) NOT NULL DEFAULT '',
    deskripsi TEXT NOT NULL,
    file_proposal_pdf VARCHAR(255) NOT NULL,
    status_pengajuan ENUM(
        'Menunggu Pembina',
        'Perlu Revisi',
        'Ditolak Pembina',
        'Ditinjau Kemahasiswaan',
        'Ditolak Kemahasiswaan',
        'Disetujui'
    ) NOT NULL DEFAULT 'Menunggu Pembina',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (id_user) REFERENCES users(id_user) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS catatan_review (
    id_review INT AUTO_INCREMENT PRIMARY KEY,
    id_pengajuan INT NOT NULL,
    id_reviewer INT NOT NULL,
    jenis_dokumen ENUM('Proposal', 'LPJ') NOT NULL DEFAULT 'Proposal',
    tahap_review ENUM('Pembina', 'Kemahasiswaan') NOT NULL,
    keputusan VARCHAR(50) NOT NULL,
    catatan_revisi TEXT,
    reviewed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (id_pengajuan) REFERENCES pengajuan_kegiatan(id_pengajuan) ON DELETE CASCADE,
    FOREIGN KEY (id_reviewer) REFERENCES users(id_user) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS laporan_kegiatan (
    id_lpj INT AUTO_INCREMENT PRIMARY KEY,
    id_pengajuan INT NOT NULL UNIQUE,
    file_lpj_pdf VARCHAR(255) NOT NULL,
    ringkasan_hasil TEXT NOT NULL,
    status_lpj ENUM(
        'Menunggu Pembina',
        'Perlu Revisi',
        'Ditolak Pembina',
        'Ditinjau Kemahasiswaan',
        'Ditolak Kemahasiswaan',
        'Disetujui'
    ) NOT NULL DEFAULT 'Menunggu Pembina',
    uploaded_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (id_pengajuan) REFERENCES pengajuan_kegiatan(id_pengajuan) ON DELETE CASCADE
);

-- Tambahkan kolom yang dibutuhkan pada database lama tanpa menghapus datanya.
SET @migration_sql = IF(
    EXISTS(
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = DATABASE()
          AND table_name = 'pengajuan_kegiatan'
          AND column_name = 'kategori_kegiatan'
    ),
    'DO 0',
    'ALTER TABLE pengajuan_kegiatan ADD COLUMN kategori_kegiatan VARCHAR(80) NOT NULL DEFAULT '''' AFTER tanggal_kegiatan'
);
PREPARE migration_statement FROM @migration_sql;
EXECUTE migration_statement;
DEALLOCATE PREPARE migration_statement;

SET @migration_sql = IF(
    EXISTS(
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = DATABASE()
          AND table_name = 'pengajuan_kegiatan'
          AND column_name = 'lokasi_kegiatan'
    ),
    'DO 0',
    'ALTER TABLE pengajuan_kegiatan ADD COLUMN lokasi_kegiatan VARCHAR(200) NOT NULL DEFAULT '''' AFTER kategori_kegiatan'
);
PREPARE migration_statement FROM @migration_sql;
EXECUTE migration_statement;
DEALLOCATE PREPARE migration_statement;

SET @migration_sql = IF(
    EXISTS(
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = DATABASE()
          AND table_name = 'catatan_review'
          AND column_name = 'jenis_dokumen'
    ),
    'DO 0',
    'ALTER TABLE catatan_review ADD COLUMN jenis_dokumen ENUM(''Proposal'', ''LPJ'') NOT NULL DEFAULT ''Proposal'' AFTER id_reviewer'
);
PREPARE migration_statement FROM @migration_sql;
EXECUTE migration_statement;
DEALLOCATE PREPARE migration_statement;

SET @migration_sql = IF(
    EXISTS(
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = DATABASE()
          AND table_name = 'laporan_kegiatan'
          AND column_name = 'status_lpj'
    ),
    'DO 0',
    'ALTER TABLE laporan_kegiatan ADD COLUMN status_lpj ENUM(''Menunggu Pembina'', ''Perlu Revisi'', ''Ditolak Pembina'', ''Ditinjau Kemahasiswaan'', ''Ditolak Kemahasiswaan'', ''Disetujui'') NOT NULL DEFAULT ''Disetujui'' AFTER ringkasan_hasil'
);
PREPARE migration_statement FROM @migration_sql;
EXECUTE migration_statement;
DEALLOCATE PREPARE migration_statement;

ALTER TABLE laporan_kegiatan
    ALTER COLUMN status_lpj SET DEFAULT 'Menunggu Pembina';

-- Kolom akun untuk aktivasi organisasi dan pergantian sandi wajib.
SET @migration_sql = IF(
    EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'users' AND column_name = 'no_hp'),
    'DO 0',
    'ALTER TABLE users ADD COLUMN no_hp VARCHAR(30) DEFAULT NULL'
);
PREPARE migration_statement FROM @migration_sql;
EXECUTE migration_statement;
DEALLOCATE PREPARE migration_statement;

SET @migration_sql = IF(
    EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'users' AND column_name = 'is_active'),
    'DO 0',
    'ALTER TABLE users ADD COLUMN is_active TINYINT(1) NOT NULL DEFAULT 1'
);
PREPARE migration_statement FROM @migration_sql;
EXECUTE migration_statement;
DEALLOCATE PREPARE migration_statement;

SET @migration_sql = IF(
    EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'users' AND column_name = 'must_change_password'),
    'DO 0',
    'ALTER TABLE users ADD COLUMN must_change_password TINYINT(1) NOT NULL DEFAULT 0'
);
PREPARE migration_statement FROM @migration_sql;
EXECUTE migration_statement;
DEALLOCATE PREPARE migration_statement;

CREATE TABLE IF NOT EXISTS organization_registrations (
    id_organisasi INT AUTO_INCREMENT PRIMARY KEY,
    nama_organisasi VARCHAR(100) NOT NULL,
    fakultas VARCHAR(100) NOT NULL,
    program_studi VARCHAR(100) NOT NULL,
    tahun_berdiri SMALLINT UNSIGNED NOT NULL,
    jumlah_anggota INT UNSIGNED NOT NULL,
    nama_ketua VARCHAR(100) NOT NULL,
    no_hp_ketua VARCHAR(30) NOT NULL,
    nama_wakil_ketua VARCHAR(100) NOT NULL,
    nama_sekretaris VARCHAR(100) NOT NULL,
    nama_bendahara VARCHAR(100) NOT NULL,
    nama_pembina VARCHAR(100) NOT NULL,
    no_hp_pembina VARCHAR(30) NOT NULL,
    username_organisasi VARCHAR(50) NOT NULL,
    username_pembina VARCHAR(50) NOT NULL,
    id_user_organisasi INT NOT NULL,
    id_user_pembina INT NOT NULL,
    status_pendaftaran ENUM('Menunggu Verifikasi', 'Disetujui', 'Ditolak') NOT NULL DEFAULT 'Menunggu Verifikasi',
    catatan_verifikasi TEXT DEFAULT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_registration_org_user (id_user_organisasi),
    UNIQUE KEY uq_registration_advisor_user (id_user_pembina),
    CONSTRAINT fk_registration_org_user FOREIGN KEY (id_user_organisasi) REFERENCES users(id_user) ON DELETE CASCADE,
    CONSTRAINT fk_registration_advisor_user FOREIGN KEY (id_user_pembina) REFERENCES users(id_user) ON DELETE CASCADE
);

-- Perbaiki hash lama hanya jika masih memakai hash awal yang salah.
UPDATE users
SET password_hash = '$2y$12$XFchsOzFI4lSGsgSldBCJe3NLxrEsIvcx6chBgcWhTsPO4XTng2Ky'
WHERE username IN ('org_hmtk', 'pembina_hmtk', 'kemahasiswaan')
  AND password_hash = '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi';

-- Akun demo untuk pengujian lokal (password semua akun: 123456).
-- Ganti atau hapus akun ini sebelum aplikasi dipublikasikan.
INSERT IGNORE INTO users (nama, username, password_hash, role, nama_organisasi) VALUES
('Pengurus HMTK', 'org_hmtk', '$2y$12$XFchsOzFI4lSGsgSldBCJe3NLxrEsIvcx6chBgcWhTsPO4XTng2Ky', 'organisasi', 'Himpunan Mahasiswa Teknik Komputer'),
('Arif Fadllullah (Pembina)', 'pembina_hmtk', '$2y$12$XFchsOzFI4lSGsgSldBCJe3NLxrEsIvcx6chBgcWhTsPO4XTng2Ky', 'pembina', 'Himpunan Mahasiswa Teknik Komputer'),
('Staf Bagian Kemahasiswaan', 'kemahasiswaan', '$2y$12$XFchsOzFI4lSGsgSldBCJe3NLxrEsIvcx6chBgcWhTsPO4XTng2Ky', 'kemahasiswaan', NULL);

SET @demo_org_id = (SELECT id_user FROM users WHERE username = 'org_hmtk' LIMIT 1);
SET @demo_advisor_id = (SELECT id_user FROM users WHERE username = 'pembina_hmtk' LIMIT 1);
SET @demo_student_affairs_id = (SELECT id_user FROM users WHERE username = 'kemahasiswaan' LIMIT 1);

-- Contoh data proposal untuk memperlihatkan status antrean, revisi, dan persetujuan.
INSERT INTO pengajuan_kegiatan
    (id_user, nama_kegiatan, tanggal_kegiatan, kategori_kegiatan, lokasi_kegiatan, deskripsi, file_proposal_pdf, status_pengajuan)
SELECT @demo_org_id, 'Seminar Teknologi dan Kewirausahaan', '2026-12-21', 'Seminar',
    'Auditorium Kampus', 'Seminar mahasiswa tentang inovasi teknologi dan kewirausahaan.',
    'demo-seminar-proposal.pdf', 'Menunggu Pembina'
WHERE NOT EXISTS (
    SELECT 1 FROM pengajuan_kegiatan
    WHERE id_user = @demo_org_id AND nama_kegiatan = 'Seminar Teknologi dan Kewirausahaan'
);

INSERT INTO pengajuan_kegiatan
    (id_user, nama_kegiatan, tanggal_kegiatan, kategori_kegiatan, lokasi_kegiatan, deskripsi, file_proposal_pdf, status_pengajuan)
SELECT @demo_org_id, 'Kelas Publik Data dan AI', '2026-11-18', 'Pelatihan',
    'Laboratorium Komputer', 'Pengenalan analisis data dan kecerdasan artifisial untuk mahasiswa.',
    'demo-kelas-ai-proposal.pdf', 'Ditinjau Kemahasiswaan'
WHERE NOT EXISTS (
    SELECT 1 FROM pengajuan_kegiatan
    WHERE id_user = @demo_org_id AND nama_kegiatan = 'Kelas Publik Data dan AI'
);

INSERT INTO pengajuan_kegiatan
    (id_user, nama_kegiatan, tanggal_kegiatan, kategori_kegiatan, lokasi_kegiatan, deskripsi, file_proposal_pdf, status_pengajuan)
SELECT @demo_org_id, 'Pelatihan Desain UI/UX', '2026-10-25', 'Pelatihan',
    'Ruang Seminar Fakultas', 'Pelatihan dasar riset pengguna dan perancangan antarmuka aplikasi.',
    'demo-uiux-proposal.pdf', 'Perlu Revisi'
WHERE NOT EXISTS (
    SELECT 1 FROM pengajuan_kegiatan
    WHERE id_user = @demo_org_id AND nama_kegiatan = 'Pelatihan Desain UI/UX'
);

INSERT INTO pengajuan_kegiatan
    (id_user, nama_kegiatan, tanggal_kegiatan, kategori_kegiatan, lokasi_kegiatan, deskripsi, file_proposal_pdf, status_pengajuan)
SELECT @demo_org_id, 'Workshop Literasi Digital', '2026-10-05', 'Workshop',
    'Aula Kampus', 'Workshop keamanan digital dan literasi informasi bagi mahasiswa.',
    'demo-workshop-proposal.pdf', 'Disetujui'
WHERE NOT EXISTS (
    SELECT 1 FROM pengajuan_kegiatan
    WHERE id_user = @demo_org_id AND nama_kegiatan = 'Workshop Literasi Digital'
);

INSERT INTO catatan_review
    (id_pengajuan, id_reviewer, jenis_dokumen, tahap_review, keputusan, catatan_revisi, reviewed_at)
SELECT p.id_pengajuan, @demo_advisor_id, 'Proposal', 'Pembina', 'Setuju', NULL, '2026-11-02 10:00:00'
FROM pengajuan_kegiatan p
WHERE p.id_user = @demo_org_id AND p.nama_kegiatan = 'Kelas Publik Data dan AI'
  AND NOT EXISTS (
      SELECT 1 FROM catatan_review r
      WHERE r.id_pengajuan = p.id_pengajuan AND r.jenis_dokumen = 'Proposal' AND r.tahap_review = 'Pembina'
  );

INSERT INTO catatan_review
    (id_pengajuan, id_reviewer, jenis_dokumen, tahap_review, keputusan, catatan_revisi, reviewed_at)
SELECT p.id_pengajuan, @demo_advisor_id, 'Proposal', 'Pembina', 'Revisi',
    'Lengkapi rincian pemateri, jadwal sesi, dan kebutuhan perlengkapan.',
    '2026-10-01 09:30:00'
FROM pengajuan_kegiatan p
WHERE p.id_user = @demo_org_id AND p.nama_kegiatan = 'Pelatihan Desain UI/UX'
  AND NOT EXISTS (
      SELECT 1 FROM catatan_review r
      WHERE r.id_pengajuan = p.id_pengajuan AND r.jenis_dokumen = 'Proposal' AND r.tahap_review = 'Pembina'
  );

INSERT INTO catatan_review
    (id_pengajuan, id_reviewer, jenis_dokumen, tahap_review, keputusan, catatan_revisi, reviewed_at)
SELECT p.id_pengajuan, @demo_advisor_id, 'Proposal', 'Pembina', 'Setuju', NULL, '2026-09-10 10:00:00'
FROM pengajuan_kegiatan p
WHERE p.id_user = @demo_org_id AND p.nama_kegiatan = 'Workshop Literasi Digital'
  AND NOT EXISTS (
      SELECT 1 FROM catatan_review r
      WHERE r.id_pengajuan = p.id_pengajuan AND r.jenis_dokumen = 'Proposal' AND r.tahap_review = 'Pembina'
  );

INSERT INTO catatan_review
    (id_pengajuan, id_reviewer, jenis_dokumen, tahap_review, keputusan, catatan_revisi, reviewed_at)
SELECT p.id_pengajuan, @demo_student_affairs_id, 'Proposal', 'Kemahasiswaan', 'Setuju', NULL, '2026-09-12 13:15:00'
FROM pengajuan_kegiatan p
WHERE p.id_user = @demo_org_id AND p.nama_kegiatan = 'Workshop Literasi Digital'
  AND NOT EXISTS (
      SELECT 1 FROM catatan_review r
      WHERE r.id_pengajuan = p.id_pengajuan AND r.jenis_dokumen = 'Proposal' AND r.tahap_review = 'Kemahasiswaan'
  );

INSERT INTO laporan_kegiatan
    (id_pengajuan, file_lpj_pdf, ringkasan_hasil, status_lpj, uploaded_at)
SELECT p.id_pengajuan, 'demo-workshop-lpj.pdf',
    'Workshop diikuti 48 mahasiswa. Peserta menyelesaikan simulasi pemeriksaan keamanan akun dan evaluasi literasi informasi.',
    'Menunggu Pembina', '2026-10-08 15:00:00'
FROM pengajuan_kegiatan p
WHERE p.id_user = @demo_org_id AND p.nama_kegiatan = 'Workshop Literasi Digital'
  AND NOT EXISTS (
      SELECT 1 FROM laporan_kegiatan l WHERE l.id_pengajuan = p.id_pengajuan
  );

INSERT INTO template_dokumen (id_user, jenis_dokumen, judul_template, file_path)
SELECT @demo_student_affairs_id, 'Proposal', 'Template Proposal Kegiatan (Demo)', 'demo-proposal-template.pdf'
WHERE NOT EXISTS (
    SELECT 1 FROM template_dokumen
    WHERE id_user = @demo_student_affairs_id AND judul_template = 'Template Proposal Kegiatan (Demo)'
);

INSERT INTO template_dokumen (id_user, jenis_dokumen, judul_template, file_path)
SELECT @demo_student_affairs_id, 'LPJ', 'Template LPJ Kegiatan (Demo)', 'demo-lpj-template.pdf'
WHERE NOT EXISTS (
    SELECT 1 FROM template_dokumen
    WHERE id_user = @demo_student_affairs_id AND judul_template = 'Template LPJ Kegiatan (Demo)'
);

