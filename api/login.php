<?php
require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../config/auth_guard.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    jsonResponse('error', 'Gunakan metode POST untuk masuk.', [], 405);
}

$usernameInput = $_POST['username'] ?? '';
$password = $_POST['password'] ?? '';
$roleInput = $_POST['role'] ?? '';

if (!is_string($usernameInput) || !is_string($password) || !is_string($roleInput)) {
    jsonResponse('error', 'Format data login tidak valid.', [], 400);
}

$username = trim($usernameInput);
$requestedRole = trim($roleInput);

if ($username === '' || $password === '') {
    jsonResponse('error', 'Username dan password wajib diisi.', [], 400);
}

if ($requestedRole !== '' && !in_array($requestedRole, ['organisasi', 'pembina', 'kemahasiswaan'], true)) {
    jsonResponse('error', 'Peran yang dipilih tidak valid.', [], 400);
}

$stmt = $pdo->prepare(
    'SELECT id_user, nama, username, password_hash, role, nama_organisasi, no_hp, is_active, must_change_password
    FROM users WHERE username = ? LIMIT 1'
);
$stmt->execute([$username]);
$user = $stmt->fetch();

if (!$user || !password_verify($password, $user['password_hash'])) {
    jsonResponse('error', 'Username atau password salah.', [], 401);
}
if ((int) $user['is_active'] !== 1) {
    jsonResponse('error', 'Akun belum aktif. Pendaftaran organisasi harus disetujui Kemahasiswaan terlebih dahulu.', [], 403);
}

if ($requestedRole !== '' && $user['role'] !== $requestedRole) {
    jsonResponse('error', 'Akun ini tidak terdaftar untuk peran yang dipilih.', [], 403);
}

if (password_needs_rehash($user['password_hash'], PASSWORD_DEFAULT)) {
    $newHash = password_hash($password, PASSWORD_DEFAULT);
    $update = $pdo->prepare('UPDATE users SET password_hash = ? WHERE id_user = ?');
    $update->execute([$newHash, $user['id_user']]);
    $user['password_hash'] = $newHash;
}

unset($user['password_hash']);
$user['must_change_password'] = (int) $user['must_change_password'];
$user['is_active'] = (int) $user['is_active'];
session_regenerate_id(true);
$_SESSION['user'] = $user;
jsonResponse('success', 'Login berhasil.', ['user' => $user]);