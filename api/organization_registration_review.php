<?php
require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../config/auth_guard.php';

requireRole(['kemahasiswaan']);
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    jsonResponse('error', 'Gunakan metode POST untuk memutuskan pendaftaran.', [], 405);
}

$idInput = $_POST['id_organisasi'] ?? null;
$decision = $_POST['keputusan'] ?? null;
$noteInput = $_POST['catatan_verifikasi'] ?? '';
if (!is_string($idInput) || !ctype_digit($idInput) || (int) $idInput < 1
    || !is_string($decision) || !in_array($decision, ['Setuju', 'Tolak'], true)
    || !is_string($noteInput)) {
    jsonResponse('error', 'Data keputusan tidak valid.', [], 400);
}
$note = trim($noteInput);
if (strlen($note) > 5000) {
    jsonResponse('error', 'Catatan verifikasi terlalu panjang.', ['field' => 'catatan_verifikasi'], 400);
}
if ($decision === 'Tolak' && $note === '') {
    jsonResponse('error', 'Alasan penolakan wajib diisi.', ['field' => 'catatan_verifikasi'], 400);
}

$registrationId = (int) $idInput;
try {
    $pdo->beginTransaction();
    $lock = $pdo->prepare(
        'SELECT id_user_organisasi, id_user_pembina, status_pendaftaran
         FROM organization_registrations WHERE id_organisasi = ? FOR UPDATE'
    );
    $lock->execute([$registrationId]);
    $registration = $lock->fetch();
    if (!$registration) {
        $pdo->rollBack();
        jsonResponse('error', 'Pendaftaran tidak ditemukan.', [], 404);
    }
    if ($registration['status_pendaftaran'] !== 'Menunggu Verifikasi') {
        $pdo->rollBack();
        jsonResponse('error', 'Pendaftaran ini sudah diputuskan.', [], 409);
    }

    $newStatus = $decision === 'Setuju' ? 'Disetujui' : 'Ditolak';
    $update = $pdo->prepare(
        'UPDATE organization_registrations
         SET status_pendaftaran = ?, catatan_verifikasi = ?
         WHERE id_organisasi = ? AND status_pendaftaran = \'Menunggu Verifikasi\''
    );
    $update->execute([$newStatus, $note === '' ? null : $note, $registrationId]);
    if ($update->rowCount() !== 1) {
        $pdo->rollBack();
        jsonResponse('error', 'Pendaftaran telah berubah. Muat ulang daftar dan coba lagi.', [], 409);
    }
    if ($decision === 'Setuju') {
        $activate = $pdo->prepare('UPDATE users SET is_active = 1 WHERE id_user IN (?, ?)');
        $activate->execute([(int) $registration['id_user_organisasi'], (int) $registration['id_user_pembina']]);
        if ($activate->rowCount() !== 2) {
            $pdo->rollBack();
            jsonResponse('error', 'Akun terkait tidak dapat diaktifkan.', [], 409);
        }
    }
    $pdo->commit();
} catch (PDOException $exception) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log('Organization registration review failed: ' . $exception->getMessage());
    jsonResponse('error', 'Keputusan tidak dapat disimpan saat ini.', [], 500);
}

jsonResponse('success', $decision === 'Setuju' ? 'Pendaftaran disetujui dan kedua akun diaktifkan.' : 'Pendaftaran ditolak.', [
    'id_organisasi' => $registrationId,
    'status_pendaftaran' => $newStatus
]);
