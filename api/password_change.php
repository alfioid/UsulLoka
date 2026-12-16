<?php
require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../config/auth_guard.php';

$user = requireRole(['organisasi', 'pembina', 'kemahasiswaan']);
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    jsonResponse('error', 'Gunakan metode POST untuk mengganti kata sandi.', [], 405);
}

$currentPassword = $_POST['current_password'] ?? null;
$newPassword = $_POST['new_password'] ?? null;
$confirmation = $_POST['new_password_confirmation'] ?? null;
if (!is_string($currentPassword) || !is_string($newPassword) || !is_string($confirmation)) {
    jsonResponse('error', 'Data kata sandi tidak valid.', [], 400);
}
if (strlen($newPassword) < 8) {
    jsonResponse('error', 'Kata sandi baru minimal 8 karakter.', ['field' => 'new_password'], 400);
}
if ($newPassword !== $confirmation) {
    jsonResponse('error', 'Konfirmasi kata sandi tidak cocok.', ['field' => 'new_password_confirmation'], 400);
}
if ($currentPassword === $newPassword) {
    jsonResponse('error', 'Kata sandi baru harus berbeda dari kata sandi saat ini.', ['field' => 'new_password'], 400);
}

$lookup = $pdo->prepare('SELECT password_hash FROM users WHERE id_user = ? LIMIT 1');
$lookup->execute([(int) $user['id_user']]);
$account = $lookup->fetch();
if (!$account || !password_verify($currentPassword, $account['password_hash'])) {
    jsonResponse('error', 'Kata sandi saat ini salah.', ['field' => 'current_password'], 401);
}
$newHash = password_hash($newPassword, PASSWORD_DEFAULT);
$update = $pdo->prepare(
    'UPDATE users SET password_hash = ?, must_change_password = 0
     WHERE id_user = ? AND password_hash = ?'
);
$update->execute([$newHash, (int) $user['id_user'], $account['password_hash']]);
if ($update->rowCount() !== 1) {
    jsonResponse('error', 'Kata sandi akun baru saja berubah. Muat ulang dan coba kembali.', [], 409);
}

$_SESSION['user']['must_change_password'] = 0;
jsonResponse('success', 'Kata sandi berhasil diganti.', [
    'user' => $_SESSION['user']
]);
