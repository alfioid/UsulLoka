<?php
require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../config/auth_guard.php';

$user = requireRole(['organisasi']);
$namaKegiatan = trim($_POST['nama_kegiatan'] ?? '');
$tanggal = trim($_POST['tanggal_kegiatan'] ?? '');
$kategori = trim($_POST['kategori_kegiatan'] ?? '');
$lokasi = trim($_POST['lokasi_kegiatan'] ?? '');
$deskripsi = trim($_POST['deskripsi'] ?? '');
$idRevisi = intval($_POST['id_pengajuan_revisi'] ?? 0);

if ($namaKegiatan === '' || $tanggal === '' || $kategori === '' || $lokasi === '' || $deskripsi === '') {
    jsonResponse('error', 'Semua isian kegiatan wajib diisi.', [], 400);
}

if ($idRevisi > 0) {
    $check = $pdo->prepare("SELECT id_pengajuan FROM pengajuan_kegiatan
        WHERE id_pengajuan = ? AND id_user = ? AND status_pengajuan = 'Perlu Revisi'");
    $check->execute([$idRevisi, $user['id_user']]);
    if (!$check->fetch()) {
        jsonResponse('error', 'Pengajuan tidak lagi menunggu revisi. Muat ulang halaman dan coba kembali.', [], 409);
    }

    $fileName = validatePdfUpload($_FILES['file_proposal'] ?? [], __DIR__ . '/../storage/proposals');
    $stmt = $pdo->prepare("UPDATE pengajuan_kegiatan 
        SET nama_kegiatan = ?, tanggal_kegiatan = ?, kategori_kegiatan = ?, lokasi_kegiatan = ?,
            deskripsi = ?, file_proposal_pdf = ?, status_pengajuan = 'Menunggu Pembina'
        WHERE id_pengajuan = ? AND id_user = ? AND status_pengajuan = 'Perlu Revisi'");
    $stmt->execute([$namaKegiatan, $tanggal, $kategori, $lokasi, $deskripsi, $fileName, $idRevisi, $user['id_user']]);
    if ($stmt->rowCount() !== 1) {
        jsonResponse('error', 'Pengajuan tidak lagi menunggu revisi. Muat ulang halaman dan coba kembali.', [], 409);
    }
    jsonResponse('success', 'Revisi proposal berhasil dikirim ulang ke Pembina.');
} else {
    $fileName = validatePdfUpload($_FILES['file_proposal'] ?? [], __DIR__ . '/../storage/proposals');
    $stmt = $pdo->prepare("INSERT INTO pengajuan_kegiatan
        (id_user, nama_kegiatan, tanggal_kegiatan, kategori_kegiatan, lokasi_kegiatan, deskripsi, file_proposal_pdf)
        VALUES (?, ?, ?, ?, ?, ?, ?)");
    $stmt->execute([$user['id_user'], $namaKegiatan, $tanggal, $kategori, $lokasi, $deskripsi, $fileName]);
    jsonResponse('success', 'Proposal kegiatan berhasil diajukan (Status: Menunggu Pembina).');
}