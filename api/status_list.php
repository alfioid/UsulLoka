<?php
require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../config/auth_guard.php';

$user = requireRole(['organisasi', 'pembina', 'kemahasiswaan']);

$templates = $pdo->query('SELECT * FROM template_dokumen ORDER BY updated_at DESC')->fetchAll();

$sql = "SELECT p.*, u.nama_organisasi, u.nama AS nama_pengaju, l.file_lpj_pdf, l.ringkasan_hasil,
            l.status_lpj, l.uploaded_at AS tgl_lpj
        FROM pengajuan_kegiatan p
        JOIN users u ON p.id_user = u.id_user
        LEFT JOIN laporan_kegiatan l ON p.id_pengajuan = l.id_pengajuan
        WHERE 1 = 1";
$params = [];
if ($user['role'] === 'organisasi') {
    $sql .= ' AND p.id_user = ?';
    $params[] = $user['id_user'];
} elseif ($user['role'] === 'pembina') {
    $sql .= ' AND u.nama_organisasi = ?';
    $params[] = $user['nama_organisasi'] ?? '';
}
$sql .= ' ORDER BY p.created_at DESC';
$stmt = $pdo->prepare($sql);
$stmt->execute($params);
$pengajuan = $stmt->fetchAll();

foreach ($pengajuan as &$row) {
    $rev = $pdo->prepare("SELECT r.*, u.nama AS nama_reviewer
        FROM catatan_review r
        JOIN users u ON r.id_reviewer = u.id_user
        WHERE r.id_pengajuan = ?
        ORDER BY r.reviewed_at DESC");
    $rev->execute([$row['id_pengajuan']]);
    $row['riwayat_review'] = [];
    $row['riwayat_review_lpj'] = [];
    foreach ($rev->fetchAll() as $review) {
        if ($review['jenis_dokumen'] === 'LPJ') {
            $row['riwayat_review_lpj'][] = $review;
        } else {
            $row['riwayat_review'][] = $review;
        }
    }
}
unset($row);

jsonResponse('success', 'Data dimuat.', [
    'user' => $user,
    'templates' => $templates,
    'pengajuan' => $pengajuan
]);