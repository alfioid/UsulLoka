<?php
require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../config/auth_guard.php';

$user = requireRole(['kemahasiswaan']);
$jenis = $_POST['jenis_dokumen'] ?? '';
$judul = trim($_POST['judul_template'] ?? '');

if (!in_array($jenis, ['Proposal', 'LPJ'], true) || $judul === '') {
    jsonResponse('error', 'Jenis dokumen dan judul template wajib diisi.', [], 400);
}

$fileName = validatePdfUpload($_FILES['file_template'] ?? [], __DIR__ . '/../storage/templates');

$pdo->prepare('INSERT INTO template_dokumen (id_user, jenis_dokumen, judul_template, file_path) VALUES (?, ?, ?, ?)')
    ->execute([$user['id_user'], $jenis, $judul, $fileName]);

jsonResponse('success', "Template $jenis terbaru berhasil dipublikasikan.");