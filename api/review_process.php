<?php
require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../config/auth_guard.php';

$user = requireRole(['pembina', 'kemahasiswaan']);
$idPengajuan = intval($_POST['id_pengajuan'] ?? 0);
$jenisDokumen = trim($_POST['jenis_dokumen'] ?? 'Proposal');
$keputusan = trim($_POST['keputusan'] ?? '');
$catatan = trim($_POST['catatan_revisi'] ?? '');

if ($idPengajuan < 1 || !in_array($jenisDokumen, ['Proposal', 'LPJ'], true)) {
    jsonResponse('error', 'Dokumen yang ditinjau tidak valid.', [], 400);
}
if (!in_array($keputusan, ['Setuju', 'Revisi', 'Tolak'], true)) {
    jsonResponse('error', 'Keputusan tidak valid.', [], 400);
}
if (($keputusan === 'Revisi' || $keputusan === 'Tolak') && $catatan === '') {
    jsonResponse('error', 'Catatan alasan wajib diisi saat meminta revisi atau menolak.', [], 400);
}

$pdo->beginTransaction();
$stmt = $pdo->prepare("SELECT p.*, u.nama_organisasi, l.status_lpj
    FROM pengajuan_kegiatan p
    JOIN users u ON p.id_user = u.id_user
    LEFT JOIN laporan_kegiatan l ON p.id_pengajuan = l.id_pengajuan
    WHERE p.id_pengajuan = ?
    FOR UPDATE");
$stmt->execute([$idPengajuan]);
$item = $stmt->fetch();

if (!$item) {
    $pdo->rollBack();
    jsonResponse('error', 'Data pengajuan tidak ditemukan.', [], 404);
}
if ($user['role'] === 'pembina' && ($user['nama_organisasi'] ?? '') !== $item['nama_organisasi']) {
    $pdo->rollBack();
    jsonResponse('error', 'Pengajuan ini bukan milik organisasi binaan Anda.', [], 403);
}
if ($jenisDokumen === 'LPJ' && $item['status_lpj'] === null) {
    $pdo->rollBack();
    jsonResponse('error', 'LPJ untuk kegiatan ini belum diunggah.', [], 404);
}

$currentStatus = $jenisDokumen === 'LPJ' ? $item['status_lpj'] : $item['status_pengajuan'];
if ($user['role'] === 'pembina') {
    if ($currentStatus !== 'Menunggu Pembina') {
        $pdo->rollBack();
        jsonResponse('error', 'Dokumen ini tidak sedang berada pada tahap pemeriksaan Pembina.', [], 400);
    }
    $newStatus = [
        'Setuju' => 'Ditinjau Kemahasiswaan',
        'Revisi' => 'Perlu Revisi',
        'Tolak' => 'Ditolak Pembina'
    ][$keputusan];
    $tahap = 'Pembina';
} else {
    if ($currentStatus !== 'Ditinjau Kemahasiswaan') {
        $pdo->rollBack();
        jsonResponse('error', 'Berkas harus disetujui Pembina sebelum dapat diverifikasi.', [], 403);
    }
    $newStatus = [
        'Setuju' => 'Disetujui',
        'Revisi' => 'Perlu Revisi',
        'Tolak' => 'Ditolak Kemahasiswaan'
    ][$keputusan];
    $tahap = 'Kemahasiswaan';
}

if ($jenisDokumen === 'LPJ') {
    $pdo->prepare('UPDATE laporan_kegiatan SET status_lpj = ? WHERE id_pengajuan = ?')
        ->execute([$newStatus, $idPengajuan]);
} else {
    $pdo->prepare('UPDATE pengajuan_kegiatan SET status_pengajuan = ? WHERE id_pengajuan = ?')
        ->execute([$newStatus, $idPengajuan]);
}
$pdo->prepare('INSERT INTO catatan_review
    (id_pengajuan, id_reviewer, jenis_dokumen, tahap_review, keputusan, catatan_revisi)
    VALUES (?, ?, ?, ?, ?, ?)')
    ->execute([$idPengajuan, $user['id_user'], $jenisDokumen, $tahap, $keputusan, $catatan]);
$pdo->commit();

jsonResponse('success', "$jenisDokumen diperbarui menjadi: $newStatus");
