<?php
require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../config/auth_guard.php';

$user = requireRole(['organisasi', 'pembina', 'kemahasiswaan']);
$registration = null;
if ($user['role'] === 'organisasi') {
    $registrationQuery = $pdo->prepare('SELECT * FROM organization_registrations WHERE id_user_organisasi = ? LIMIT 1');
    $registrationQuery->execute([(int) $user['id_user']]);
    $registration = $registrationQuery->fetch() ?: null;
} elseif ($user['role'] === 'pembina') {
    $registrationQuery = $pdo->prepare('SELECT * FROM organization_registrations WHERE id_user_pembina = ? LIMIT 1');
    $registrationQuery->execute([(int) $user['id_user']]);
    $registration = $registrationQuery->fetch() ?: null;
}

$publicRegistration = static function ($row) {
    if (!$row) {
        return null;
    }
    $fields = [
        'id_organisasi', 'nama_organisasi', 'fakultas', 'program_studi', 'tahun_berdiri',
        'jumlah_anggota', 'nama_ketua', 'no_hp_ketua', 'nama_wakil_ketua', 'nama_sekretaris',
        'nama_bendahara', 'nama_pembina', 'no_hp_pembina', 'status_pendaftaran',
        'catatan_verifikasi', 'created_at'
    ];
    return array_intersect_key($row, array_flip($fields));
};

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    jsonResponse('success', 'Profil dimuat.', [
        'user' => $user,
        'registration' => $publicRegistration($registration)
    ]);
}
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    jsonResponse('error', 'Gunakan metode GET atau POST.', [], 405);
}

$name = $_POST['nama'] ?? null;
$username = $_POST['username'] ?? null;
$phone = $_POST['no_hp'] ?? '';
if (!is_string($name) || !is_string($username) || !is_string($phone)) {
    jsonResponse('error', 'Data profil tidak valid.', [], 400);
}
$name = trim($name);
$username = trim($username);
$phone = trim($phone);
if ($name === '' || strlen($name) > 100) {
    jsonResponse('error', 'Nama wajib diisi dan maksimal 100 karakter.', ['field' => 'nama'], 400);
}
if (!preg_match('/^[A-Za-z0-9._-]{3,50}$/', $username)) {
    jsonResponse('error', 'Username harus 3–50 karakter dan hanya boleh berisi huruf, angka, titik, garis bawah, atau tanda hubung.', ['field' => 'username'], 400);
}
if ($phone !== '' && (!preg_match('/^[0-9+(). -]{7,30}$/', $phone) || strlen(preg_replace('/\D/', '', $phone)) < 7)) {
    jsonResponse('error', 'Nomor telepon tidak valid.', ['field' => 'no_hp'], 400);
}
if ($user['role'] === 'organisasi' && $registration && $phone === '') {
    jsonResponse('error', 'Kontak ketua wajib diisi.', ['field' => 'no_hp'], 400);
}

$usernameCheck = $pdo->prepare('SELECT id_user FROM users WHERE username = ? AND id_user <> ? LIMIT 1');
$usernameCheck->execute([$username, (int) $user['id_user']]);
if ($usernameCheck->fetch()) {
    jsonResponse('error', 'Username sudah digunakan.', ['field' => 'username'], 409);
}

$updates = [];
$newOrganizationName = null;
if ($user['role'] === 'organisasi' && $registration) {
    $profileFields = [
        'nama_organisasi' => 100,
        'fakultas' => 100,
        'program_studi' => 100,
        'nama_wakil_ketua' => 100,
        'nama_sekretaris' => 100,
        'nama_bendahara' => 100,
        'nama_pembina' => 100,
        'no_hp_pembina' => 30
    ];
    foreach ($profileFields as $field => $maxLength) {
        $value = $_POST[$field] ?? null;
        if (!is_string($value)) {
            jsonResponse('error', 'Data profil organisasi tidak lengkap.', ['field' => $field], 400);
        }
        $value = trim($value);
        if ($value === '' || strlen($value) > $maxLength) {
            jsonResponse('error', 'Periksa kolom ' . $field . '.', ['field' => $field], 400);
        }
        $updates[$field] = $value;
    }
    $updates['no_hp_ketua'] = $phone;
    foreach (['no_hp_ketua', 'no_hp_pembina'] as $field) {
        if (!preg_match('/^[0-9+(). -]{7,30}$/', $updates[$field]) || strlen(preg_replace('/\D/', '', $updates[$field])) < 7) {
            jsonResponse('error', 'Nomor telepon tidak valid.', ['field' => $field], 400);
        }
    }
    $updates['nama_ketua'] = $name;
    $yearInput = $_POST['tahun_berdiri'] ?? null;
    $membersInput = $_POST['jumlah_anggota'] ?? null;
    if (!is_string($yearInput) || !ctype_digit($yearInput) || (int) $yearInput < 1900 || (int) $yearInput > (int) date('Y')) {
        jsonResponse('error', 'Tahun berdiri tidak valid.', ['field' => 'tahun_berdiri'], 400);
    }
    if (!is_string($membersInput) || !ctype_digit($membersInput) || (int) $membersInput < 1 || (int) $membersInput > 100000) {
        jsonResponse('error', 'Jumlah anggota tidak valid.', ['field' => 'jumlah_anggota'], 400);
    }
    $updates['tahun_berdiri'] = (int) $yearInput;
    $updates['jumlah_anggota'] = (int) $membersInput;
    $newOrganizationName = $updates['nama_organisasi'];
} elseif ($user['role'] === 'pembina' && $registration) {
    foreach (['nama_pembina' => $name, 'no_hp_pembina' => $phone] as $field => $value) {
        if ($field === 'no_hp_pembina' && $value === '') {
            jsonResponse('error', 'Nomor telepon Pembina wajib diisi.', ['field' => 'no_hp'], 400);
        }
        $updates[$field] = $value;
    }
    $orgPhone = $_POST['no_hp_ketua'] ?? $registration['no_hp_ketua'];
    if (!is_string($orgPhone)) {
        jsonResponse('error', 'Nomor kontak organisasi tidak valid.', ['field' => 'no_hp_ketua'], 400);
    }
    $orgPhone = trim($orgPhone);
    if (!preg_match('/^[0-9+(). -]{7,30}$/', $orgPhone) || strlen(preg_replace('/\D/', '', $orgPhone)) < 7) {
        jsonResponse('error', 'Nomor kontak organisasi tidak valid.', ['field' => 'no_hp_ketua'], 400);
    }
    $updates['no_hp_ketua'] = $orgPhone;
} elseif ($user['role'] === 'pembina') {
    $updates['nama_pembina'] = $name;
}

try {
    $pdo->beginTransaction();
    $updateUser = $pdo->prepare('UPDATE users SET nama = ?, username = ?, no_hp = ? WHERE id_user = ?');
    $updateUser->execute([$name, $username, $phone === '' ? null : $phone, (int) $user['id_user']]);
    if ($registration && $updates) {
        $userUpdate = $pdo->prepare('UPDATE organization_registrations SET ' .
            implode(', ', array_map(static function ($field) {
                return $field . ' = ?';
            }, array_keys($updates))) .
            ' WHERE id_organisasi = ?');
        $userUpdate->execute(array_merge(array_values($updates), [(int) $registration['id_organisasi']]));
    }
    if ($user['role'] === 'organisasi' && $newOrganizationName !== null) {
        if ($registration) {
            $sync = $pdo->prepare('UPDATE users SET nama_organisasi = ? WHERE id_user IN (?, ?)');
            $sync->execute([$newOrganizationName, (int) $registration['id_user_organisasi'], (int) $registration['id_user_pembina']]);
        } else {
            $sync = $pdo->prepare('UPDATE users SET nama_organisasi = ? WHERE id_user = ?');
            $sync->execute([$newOrganizationName, (int) $user['id_user']]);
        }
    }
    $pdo->commit();
} catch (PDOException $exception) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    if ($exception->getCode() === '23000') {
        jsonResponse('error', 'Username sudah digunakan.', ['field' => 'username'], 409);
    }
    error_log('Account profile update failed: ' . $exception->getMessage());
    jsonResponse('error', 'Profil tidak dapat disimpan saat ini.', [], 500);
}

$user['nama'] = $name;
$user['username'] = $username;
$user['no_hp'] = $phone === '' ? null : $phone;
if ($newOrganizationName !== null) {
    $user['nama_organisasi'] = $newOrganizationName;
}
$_SESSION['user'] = $user;
if ($user['role'] === 'organisasi') {
    $registrationQuery->execute([(int) $user['id_user']]);
    $registration = $registrationQuery->fetch() ?: null;
} elseif ($user['role'] === 'pembina') {
    $registrationQuery->execute([(int) $user['id_user']]);
    $registration = $registrationQuery->fetch() ?: null;
}
jsonResponse('success', 'Profil berhasil diperbarui.', [
    'user' => $user,
    'registration' => $publicRegistration($registration)
]);
