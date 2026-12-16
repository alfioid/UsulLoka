<?php
require_once __DIR__ . '/../config/auth_guard.php';
if (!isset($_SESSION['user'])) {
    jsonResponse('error', 'Belum login.', [], 401);
}
jsonResponse('success', 'Sesi aktif.', ['user' => $_SESSION['user']]);