<?php
if (session_status() === PHP_SESSION_NONE) {
    $isHttps = !empty($_SERVER['HTTPS']) && strtolower((string) $_SERVER['HTTPS']) !== 'off';
    $isHttps = $isHttps || (isset($_SERVER['SERVER_PORT']) && (int) $_SERVER['SERVER_PORT'] === 443);

    ini_set('session.use_strict_mode', '1');
    ini_set('session.use_only_cookies', '1');
    session_set_cookie_params([
        'lifetime' => 0,
        'path' => '/',
        'secure' => $isHttps,
        'httponly' => true,
        'samesite' => 'Lax'
    ]);
    session_start();
}

function jsonResponse(string $status, string $message, array $data = [], int $code = 200): void {
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(array_merge(['status' => $status, 'message' => $message], $data));
    exit;
}

function requireRole(array $allowedRoles): array {
    if (!isset($_SESSION['user'])) {
        jsonResponse('error', 'Sesi berakhir. Silakan login kembali.', [], 401);
    }
    if (!empty($_SESSION['user']['must_change_password'])) {
        $allowedWhileForced = ['account_settings.php', 'password_change.php'];
        $currentScript = basename((string) ($_SERVER['SCRIPT_FILENAME'] ?? ''));
        if (!in_array($currentScript, $allowedWhileForced, true)) {
            jsonResponse('error', 'Ganti kata sandi sementara sebelum menggunakan layanan.', [
                'must_change_password' => true
            ], 403);
        }
    }
    if (!in_array($_SESSION['user']['role'], $allowedRoles, true)) {
        jsonResponse('error', 'Akses ditolak untuk peran Anda.', [], 403);
    }
    return $_SESSION['user'];
}

function validatePdfUpload(array $file, string $targetDir): string {
    if (!isset($file['error']) || $file['error'] !== UPLOAD_ERR_OK) {
        jsonResponse('error', 'Berkas PDF wajib diunggah dan tidak boleh rusak.', [], 400);
    }
    $ext = strtolower(pathinfo($file['name'], PATHINFO_EXTENSION));
    $finfo = new finfo(FILEINFO_MIME_TYPE);
    $mime = $finfo->file($file['tmp_name']);

    if ($ext !== 'pdf' || $mime !== 'application/pdf') {
        jsonResponse('error', 'Format berkas ditolak. Hanya file berformat PDF (.pdf) yang diperbolehkan.', [], 400);
    }

    if (!is_dir($targetDir)) {
        mkdir($targetDir, 0775, true);
    }

    $safeName = uniqid('doc_', true) . '.pdf';
    $destPath = rtrim($targetDir, '/') . '/' . $safeName;
    if (!move_uploaded_file($file['tmp_name'], $destPath)) {
        jsonResponse('error', 'Gagal menyimpan file PDF ke server.', [], 500);
    }
    return $safeName;
}