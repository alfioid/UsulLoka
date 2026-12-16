<?php
require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../config/auth_guard.php';

$user = requireRole(['organisasi']);
$idPengajuan = intval($_POST['id_pengajuan'] ?? 0);
$ringkasan = trim($_POST['ringkasan_hasil'] ?? '');

$stmt = $pdo->prepare('SELECT * FROM pengajuan_kegiatan WHERE id_pengajuan = ? AND id_user = ?');
$stmt->execute([$idPengajuan, $user['id_user']]);
$item = $stmt->fetch();

if (!$item) {
    jsonResponse('error', 'Pengajuan kegiatan tidak ditemukan.', [], 404);
}
if ($item['status_pengajuan'] !== 'Disetujui') {
    jsonResponse('error', 'Unggah LPJ ditolak: Proposal terkait belum berstatus Disetujui.', [], 403);
}
if ($ringkasan === '') {
    jsonResponse('error', 'Ringkasan hasil kegiatan wajib diisi.', [], 400);
}

$existing = $pdo->prepare('SELECT status_lpj FROM laporan_kegiatan WHERE id_pengajuan = ?');
$existing->execute([$idPengajuan]);
$existingLpj = $existing->fetch();
if ($existingLpj && $existingLpj['status_lpj'] !== 'Perlu Revisi') {
    jsonResponse('error', 'LPJ hanya dapat dikirim ulang jika diminta revisi.', [], 409);
}

$fileLpj = validatePdfUpload($_FILES['file_lpj'] ?? [], __DIR__ . '/../storage/lpj');

if ($existingLpj) {
    $pdo->prepare("UPDATE laporan_kegiatan
        SET file_lpj_pdf = ?, ringkasan_hasil = ?, status_lpj = 'Menunggu Pembina', uploaded_at = CURRENT_TIMESTAMP
        WHERE id_pengajuan = ?")
        ->execute([$fileLpj, $ringkasan, $idPengajuan]);
} else {
    $pdo->prepare("INSERT INTO laporan_kegiatan (id_pengajuan, file_lpj_pdf, ringkasan_hasil, status_lpj)
        VALUES (?, ?, ?, 'Menunggu Pembina')")
        ->execute([$idPengajuan, $fileLpj, $ringkasan]);
}

jsonResponse('success', 'LPJ berhasil diunggah dan masuk ke antrean tinjauan Pembina.');