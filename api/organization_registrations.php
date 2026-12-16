<?php
require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../config/auth_guard.php';

requireRole(['kemahasiswaan']);
if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    jsonResponse('error', 'Gunakan metode GET untuk memuat pendaftaran.', [], 405);
}

$stmt = $pdo->query(
    "SELECT id_organisasi, nama_organisasi, fakultas, program_studi, tahun_berdiri,
            jumlah_anggota, nama_ketua, no_hp_ketua, nama_wakil_ketua, nama_sekretaris,
            nama_bendahara, nama_pembina, no_hp_pembina, username_organisasi,
            username_pembina, status_pendaftaran, catatan_verifikasi, created_at
     FROM organization_registrations
     WHERE status_pendaftaran = 'Menunggu Verifikasi'
     ORDER BY created_at ASC"
);
jsonResponse('success', 'Pendaftaran menunggu verifikasi dimuat.', [
    'registrations' => $stmt->fetchAll()
]);
