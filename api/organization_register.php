<?php
require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../config/auth_guard.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    jsonResponse('error', 'Gunakan metode POST untuk mendaftar.', [], 405);
}

$textFields = [
    'nama_organisasi' => 100,
    'fakultas' => 100,
    'program_studi' => 100,
    'nama_ketua' => 100,
    'no_hp_ketua' => 30,
    'nama_wakil_ketua' => 100,
    'nama_sekretaris' => 100,
    'nama_bendahara' => 100,
    'nama_pembina' => 100,
    'no_hp_pembina' => 30,
    'username_organisasi' => 50,
    'username_pembina' => 50
];
$values = [];
foreach ($textFields as $field => $maxLength) {
    $value = $_POST[$field] ?? null;
    if (!is_string($value)) {
        jsonResponse('error', 'Data pendaftaran tidak lengkap atau tidak valid.', ['field' => $field], 400);
    }
    $value = trim($value);
    if ($value === '' || strlen($value) > $maxLength) {
        jsonResponse('error', 'Periksa kolom ' . $field . '.', ['field' => $field], 400);
    }
    $values[$field] = $value;
}

foreach (['username_organisasi', 'username_pembina'] as $usernameField) {
    if (!preg_match('/^[A-Za-z0-9._-]{3,50}$/', $values[$usernameField])) {
        jsonResponse('error', 'Username harus 3–50 karakter dan hanya boleh berisi huruf, angka, titik, garis bawah, atau tanda hubung.', ['field' => $usernameField], 400);
    }
}
if (strcasecmp($values['username_organisasi'], $values['username_pembina']) === 0) {
    jsonResponse('error', 'Username organisasi dan Pembina harus berbeda.', [], 400);
}

foreach (['no_hp_ketua', 'no_hp_pembina'] as $phoneField) {
    if (!preg_match('/^[0-9+(). -]{7,30}$/', $values[$phoneField]) || strlen(preg_replace('/\D/', '', $values[$phoneField])) < 7) {
        jsonResponse('error', 'Nomor telepon tidak valid.', ['field' => $phoneField], 400);
    }
}

$yearInput = $_POST['tahun_berdiri'] ?? null;
$membersInput = $_POST['jumlah_anggota'] ?? null;
if (!is_string($yearInput) || !ctype_digit($yearInput) || (int) $yearInput < 1900 || (int) $yearInput > (int) date('Y')) {
    jsonResponse('error', 'Tahun berdiri tidak valid.', ['field' => 'tahun_berdiri'], 400);
}
if (!is_string($membersInput) || !ctype_digit($membersInput) || (int) $membersInput < 1 || (int) $membersInput > 100000) {
    jsonResponse('error', 'Jumlah anggota harus berupa angka antara 1 dan 100000.', ['field' => 'jumlah_anggota'], 400);
}

$orgPassword = '12345678';
$advisorPassword = '12345678';

try {
    $pdo->beginTransaction();
    $orgInsert = $pdo->prepare(
        "INSERT INTO users (nama, username, password_hash, role, nama_organisasi, no_hp, is_active, must_change_password)
         VALUES (?, ?, ?, 'organisasi', ?, ?, 0, 1)"
    );
    $orgInsert->execute([
        $values['nama_ketua'],
        $values['username_organisasi'],
        password_hash($orgPassword, PASSWORD_DEFAULT),
        $values['nama_organisasi'],
        $values['no_hp_ketua']
    ]);
    $orgUserId = (int) $pdo->lastInsertId();

    $advisorInsert = $pdo->prepare(
        "INSERT INTO users (nama, username, password_hash, role, nama_organisasi, no_hp, is_active, must_change_password)
         VALUES (?, ?, ?, 'pembina', ?, ?, 0, 1)"
    );
    $advisorInsert->execute([
        $values['nama_pembina'],
        $values['username_pembina'],
        password_hash($advisorPassword, PASSWORD_DEFAULT),
        $values['nama_organisasi'],
        $values['no_hp_pembina']
    ]);
    $advisorUserId = (int) $pdo->lastInsertId();

    $registration = $pdo->prepare(
        "INSERT INTO organization_registrations (
            nama_organisasi, fakultas, program_studi, tahun_berdiri, jumlah_anggota,
            nama_ketua, no_hp_ketua, nama_wakil_ketua, nama_sekretaris, nama_bendahara,
            nama_pembina, no_hp_pembina, username_organisasi, username_pembina,
            id_user_organisasi, id_user_pembina
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
    );
    $registration->execute([
        $values['nama_organisasi'], $values['fakultas'], $values['program_studi'],
        (int) $yearInput, (int) $membersInput, $values['nama_ketua'], $values['no_hp_ketua'],
        $values['nama_wakil_ketua'], $values['nama_sekretaris'], $values['nama_bendahara'],
        $values['nama_pembina'], $values['no_hp_pembina'], $values['username_organisasi'],
        $values['username_pembina'], $orgUserId, $advisorUserId
    ]);
    $registrationId = (int) $pdo->lastInsertId();
    $pdo->commit();
} catch (PDOException $exception) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    if ($exception->getCode() === '23000') {
        jsonResponse('error', 'Salah satu username sudah digunakan. Pilih username lain.', [], 409);
    }
    error_log('Organization registration failed: ' . $exception->getMessage());
    jsonResponse('error', 'Pendaftaran tidak dapat disimpan saat ini.', [], 500);
}

header('Cache-Control: no-store, private');
jsonResponse('success', 'Pendaftaran tersimpan dan menunggu persetujuan Kemahasiswaan.', [
    'id_organisasi' => $registrationId,
    'credentials' => [
        'organization' => [
            'username' => $values['username_organisasi'],
            'temporary_password' => $orgPassword
        ],
        'advisor' => [
            'username' => $values['username_pembina'],
            'temporary_password' => $advisorPassword
        ]
    ],
    'notice' => 'Kedua akun belum dapat digunakan sampai pendaftaran disetujui. Setelah disetujui, masing-masing pemilik akun wajib mengganti kata sandi saat login pertama. Serahkan kredensial Pembina kepada Pembina.'
]);
