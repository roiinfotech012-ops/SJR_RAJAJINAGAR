<?php
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PATCH, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization');
header('Cache-Control: no-store, no-cache, must-revalidate');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

require_once __DIR__ . '/db.php';

$type = isset($_GET['type']) ? trim($_GET['type']) : 'gallery';
$limit = isset($_GET['limit']) ? intval($_GET['limit']) : 500;
$onlyVisible = isset($_GET['only_visible']) && ($_GET['only_visible'] === '1' || $_GET['only_visible'] === 'true');

function formatContentRow($row) {
    $fieldsRaw = $row['fields'] ?? '{}';
    $fieldsDecoded = is_string($fieldsRaw) ? json_decode($fieldsRaw, true) : $fieldsRaw;
    if (!is_array($fieldsDecoded) || empty($fieldsDecoded)) {
        $fieldsDecoded = new stdClass();
    }
    return [
        'id' => $row['id'],
        'type' => $row['type'],
        'title' => $row['title'],
        'subtitle' => $row['subtitle'] ?? '',
        'body' => $row['body'] ?? '',
        'image_url' => $row['image_url'] ?? '',
        'category' => $row['category'] ?? '',
        'published_at' => $row['published_at'] ?? null,
        'is_visible' => ($row['is_visible'] === true || $row['is_visible'] === 't' || $row['is_visible'] === '1' || $row['is_visible'] === 1),
        'display_order' => intval($row['display_order'] ?? 0),
        'fields' => $fieldsDecoded,
        'created_at' => $row['created_at'],
        'updated_at' => $row['updated_at']
    ];
}

try {
    $conn = OpenCon();
    if (!($conn instanceof PDO)) {
        throw new Exception("PDO PostgreSQL connection is required.");
    }

    $method = $_SERVER['REQUEST_METHOD'];

    if ($method === 'GET') {
        $sql = "
            SELECT id, type, title, subtitle, body, image_url, category, published_at, is_visible, display_order, fields, created_at, updated_at
            FROM admin_content
            WHERE type = :type
        ";
        if ($onlyVisible) {
            $sql .= " AND is_visible = TRUE ";
        }
        $sql .= " ORDER BY updated_at DESC, created_at DESC, display_order ASC LIMIT :limit ";

        $stmt = $conn->prepare($sql);
        $stmt->bindValue(':type', $type, PDO::PARAM_STR);
        $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
        $stmt->execute();
        $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);

        $items = array_map('formatContentRow', $rows);
        echo json_encode(['items' => $items, 'total' => count($items)]);
        exit;
    }

    if ($method === 'POST' || $method === 'PATCH') {
        $raw = file_get_contents('php://input');
        $data = json_decode($raw, true);
        if (!is_array($data)) {
            $data = $_POST;
        }

        $idParam = isset($_GET['id']) ? trim($_GET['id']) : '';
        $id = $idParam !== '' ? $idParam : (!empty($data['id']) ? trim($data['id']) : uniqid($type . '_', true));
        $title = isset($data['title']) ? trim($data['title']) : 'Untitled';
        if ($title === '') $title = 'Untitled';
        $subtitle = isset($data['subtitle']) ? trim($data['subtitle']) : '';
        $body = isset($data['body']) ? trim($data['body']) : '';
        $imageUrl = isset($data['image_url']) ? trim($data['image_url']) : '';
        $category = isset($data['category']) ? trim($data['category']) : '';
        $publishedAt = !empty($data['published_at']) ? trim($data['published_at']) : null;
        $isVisible = array_key_exists('is_visible', $data) ? (bool)$data['is_visible'] : true;
        $displayOrder = isset($data['display_order']) ? intval($data['display_order']) : 0;
        $fields = (isset($data['fields']) && is_array($data['fields'])) ? json_encode($data['fields']) : '{}';

        $stmt = $conn->prepare("
            INSERT INTO admin_content (
                id, type, title, subtitle, body, image_url, category, published_at, is_visible, display_order, fields, created_at, updated_at
            ) VALUES (
                :id, :type, :title, :subtitle, :body, :image_url, :category, :published_at, :is_visible, :display_order, :fields::jsonb, NOW(), NOW()
            )
            ON CONFLICT (id) DO UPDATE SET
                title = EXCLUDED.title,
                subtitle = EXCLUDED.subtitle,
                body = EXCLUDED.body,
                image_url = EXCLUDED.image_url,
                category = EXCLUDED.category,
                published_at = COALESCE(EXCLUDED.published_at, admin_content.published_at),
                is_visible = EXCLUDED.is_visible,
                display_order = EXCLUDED.display_order,
                fields = EXCLUDED.fields,
                updated_at = NOW()
            RETURNING id, type, title, subtitle, body, image_url, category, published_at, is_visible, display_order, fields, created_at, updated_at
        ");
        $stmt->bindValue(':id', $id, PDO::PARAM_STR);
        $stmt->bindValue(':type', $type, PDO::PARAM_STR);
        $stmt->bindValue(':title', $title, PDO::PARAM_STR);
        $stmt->bindValue(':subtitle', $subtitle, PDO::PARAM_STR);
        $stmt->bindValue(':body', $body, PDO::PARAM_STR);
        $stmt->bindValue(':image_url', $imageUrl, PDO::PARAM_STR);
        $stmt->bindValue(':category', $category, PDO::PARAM_STR);
        if ($publishedAt !== null) {
            $stmt->bindValue(':published_at', $publishedAt, PDO::PARAM_STR);
        } else {
            $stmt->bindValue(':published_at', null, PDO::PARAM_NULL);
        }
        $stmt->bindValue(':is_visible', $isVisible ? 'true' : 'false', PDO::PARAM_STR);
        $stmt->bindValue(':display_order', $displayOrder, PDO::PARAM_INT);
        $stmt->bindValue(':fields', $fields, PDO::PARAM_STR);
        $stmt->execute();

        $savedRow = $stmt->fetch(PDO::FETCH_ASSOC);
        echo json_encode([
            'success' => true,
            'id' => $id,
            'item' => $savedRow ? formatContentRow($savedRow) : null
        ]);
        exit;
    }

    if ($method === 'DELETE') {
        $id = isset($_GET['id']) ? trim($_GET['id']) : '';
        if (!$id) {
            http_response_code(400);
            echo json_encode(['error' => 'ID is required for deletion.']);
            exit;
        }

        $stmt = $conn->prepare("DELETE FROM admin_content WHERE id = :id");
        $stmt->execute([':id' => $id]);

        echo json_encode(['success' => true, 'deleted' => $id]);
        exit;
    }

    http_response_code(405);
    echo json_encode(['error' => 'Method not allowed.']);
} catch (Exception $e) {
    http_response_code(500);
    echo json_encode([
        'error' => $e->getMessage()
    ]);
}
?>
