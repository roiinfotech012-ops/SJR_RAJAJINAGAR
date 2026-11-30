<?php
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['error' => 'Method not allowed.']);
    exit;
}

if (!isset($_FILES['file']) || $_FILES['file']['error'] !== UPLOAD_ERR_OK) {
    $code = isset($_FILES['file']['error']) ? $_FILES['file']['error'] : -1;
    http_response_code(400);
    echo json_encode(['error' => "File upload failed (error code: {$code})."]);
    exit;
}

$file = $_FILES['file'];
$originalName = basename($file['name']);
$ext = strtolower(pathinfo($originalName, PATHINFO_EXTENSION));
$allowed = ['pdf', 'png', 'jpg', 'jpeg', 'webp', 'gif'];

if (!in_array($ext, $allowed, true)) {
    http_response_code(400);
    echo json_encode(['error' => 'Unsupported file type. Allowed: PDF, PNG, JPG, WEBP, GIF.']);
    exit;
}

$uploadDir = dirname(__DIR__) . '/uploads/documents';
if (!is_dir($uploadDir)) {
    if (!mkdir($uploadDir, 0755, true) && !is_dir($uploadDir)) {
        http_response_code(500);
        echo json_encode(['error' => 'Unable to create upload directory on server.']);
        exit;
    }
}

$safeBase = preg_replace('/[^a-zA-Z0-9_-]+/', '-', pathinfo($originalName, PATHINFO_FILENAME));
$safeBase = trim($safeBase, '-');
if ($safeBase === '') $safeBase = 'document';

$targetName = $safeBase . '-' . uniqid() . '.' . $ext;
$targetPath = $uploadDir . '/' . $targetName;

if (!move_uploaded_file($file['tmp_name'], $targetPath)) {
    http_response_code(500);
    echo json_encode(['error' => 'Failed to save uploaded file to server disk.']);
    exit;
}

echo json_encode([
    'success' => true,
    'url' => '/uploads/documents/' . $targetName,
    'filename' => $originalName,
    'size' => intval($file['size']),
]);
?>
