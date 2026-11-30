<?php
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PATCH, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

require_once __DIR__ . '/db.php';

function formatEnquiryRow($row) {
    $submittedRaw = $row['submitted_data'] ?? '{}';
    $submitted = is_string($submittedRaw) ? json_decode($submittedRaw, true) : $submittedRaw;
    if (!is_array($submitted)) $submitted = [];
    return [
        'id' => $row['id'],
        'source' => $row['source'],
        'name' => $row['name'],
        'contact' => $row['contact'],
        'email' => $row['email'] ?? '',
        'status' => $row['status'] ?? 'Not Contacted',
        'first_contacted_at' => $row['first_contacted_at'] ?? null,
        'next_follow_up_at' => $row['next_follow_up_at'] ?? null,
        'last_follow_up_at' => $row['last_follow_up_at'] ?? null,
        'submitted_data' => empty($submitted) ? new stdClass() : $submitted,
        'created_at' => $row['created_at'],
        'updated_at' => $row['updated_at'],
    ];
}

try {
    $conn = OpenCon();
    if (!($conn instanceof PDO)) {
        throw new Exception("PDO PostgreSQL connection is required.");
    }

    $method = $_SERVER['REQUEST_METHOD'];

    if ($method === 'GET') {
        if (isset($_GET['stats']) && $_GET['stats'] === '1') {
            $summaryRow = $conn->query("SELECT COUNT(*) AS total, COUNT(*) FILTER (WHERE status = 'Not Contacted') AS \"notContacted\", COUNT(*) FILTER (WHERE status = 'Follow Up') AS \"followUp\", COUNT(*) FILTER (WHERE status = 'Admitted') AS admitted FROM enquiries")->fetch(PDO::FETCH_ASSOC);
            $byStatus = $conn->query("SELECT status, COUNT(*)::int AS count FROM enquiries GROUP BY status")->fetchAll(PDO::FETCH_ASSOC);
            $bySource = $conn->query("SELECT source, COUNT(*)::int AS count FROM enquiries GROUP BY source")->fetchAll(PDO::FETCH_ASSOC);
            $recentRows = $conn->query("SELECT * FROM enquiries ORDER BY created_at DESC LIMIT 6")->fetchAll(PDO::FETCH_ASSOC);

            echo json_encode([
                'summary' => [
                    'total' => intval($summaryRow['total'] ?? 0),
                    'notContacted' => intval($summaryRow['notContacted'] ?? 0),
                    'followUp' => intval($summaryRow['followUp'] ?? 0),
                    'admitted' => intval($summaryRow['admitted'] ?? 0),
                ],
                'byStatus' => $byStatus,
                'bySource' => $bySource,
                'recent' => array_map('formatEnquiryRow', $recentRows),
            ]);
            exit;
        }

        if (!empty($_GET['id'])) {
            $id = trim($_GET['id']);
            $stmt = $conn->prepare("SELECT * FROM enquiries WHERE id = :id");
            $stmt->execute([':id' => $id]);
            $row = $stmt->fetch(PDO::FETCH_ASSOC);
            if (!$row) {
                http_response_code(404);
                echo json_encode(['error' => 'Enquiry not found.']);
                exit;
            }
            $fStmt = $conn->prepare("SELECT * FROM follow_ups WHERE enquiry_id = :id ORDER BY created_at ASC");
            $fStmt->execute([':id' => $id]);
            $followUps = $fStmt->fetchAll(PDO::FETCH_ASSOC);

            echo json_encode([
                'enquiry' => formatEnquiryRow($row),
                'followUps' => $followUps,
            ]);
            exit;
        }

        $source = isset($_GET['source']) ? trim($_GET['source']) : 'all';
        $search = isset($_GET['search']) ? trim($_GET['search']) : '';
        $status = isset($_GET['status']) ? trim($_GET['status']) : '';
        $sort = isset($_GET['sort']) ? trim($_GET['sort']) : 'latest';
        $page = max(1, isset($_GET['page']) ? intval($_GET['page']) : 1);
        $limit = max(1, min(100, isset($_GET['limit']) ? intval($_GET['limit']) : 15));
        $offset = ($page - 1) * $limit;

        $where = [];
        $params = [];
        if ($source !== '' && $source !== 'all') {
            $where[] = "source = :source";
            $params[':source'] = $source;
        }
        if ($status !== '' && $status !== 'all') {
            $where[] = "status = :status";
            $params[':status'] = $status;
        }
        if ($search !== '') {
            $where[] = "(name ILIKE :search OR contact ILIKE :search OR email ILIKE :search)";
            $params[':search'] = "%{$search}%";
        }
        $whereSql = count($where) > 0 ? ("WHERE " . implode(" AND ", $where)) : "";
        $orderSql = ($sort === 'oldest') ? "ORDER BY created_at ASC" : "ORDER BY created_at DESC";

        $countStmt = $conn->prepare("SELECT COUNT(*) FROM enquiries {$whereSql}");
        $countStmt->execute($params);
        $total = intval($countStmt->fetchColumn());

        $stmt = $conn->prepare("SELECT * FROM enquiries {$whereSql} {$orderSql} LIMIT :limit OFFSET :offset");
        foreach ($params as $k => $v) {
            $stmt->bindValue($k, $v, PDO::PARAM_STR);
        }
        $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
        $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        $stmt->execute();
        $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);

        echo json_encode([
            'items' => array_map('formatEnquiryRow', $rows),
            'total' => $total,
            'page' => $page,
            'totalPages' => max(1, (int)ceil($total / $limit)),
        ]);
        exit;
    }

    if ($method === 'POST') {
        $raw = file_get_contents('php://input');
        $data = json_decode($raw, true) ?: $_POST;

        $source = isset($data['source']) ? trim($data['source']) : 'contact';
        $fields = isset($data['fields']) && is_array($data['fields']) ? $data['fields'] : $data;

        $name = isset($fields['name']) ? trim($fields['name']) : '';
        $contact = isset($fields['contact']) ? trim($fields['contact']) : (isset($fields['phone']) ? trim($fields['phone']) : (isset($fields['mobile']) ? trim($fields['mobile']) : ''));
        $email = isset($fields['email']) ? trim($fields['email']) : '';

        if (empty($name) || empty($contact)) {
            http_response_code(400);
            echo json_encode(['error' => 'Name and contact number are required.']);
            exit;
        }

        $id = uniqid('enq_', true);
        $fieldsJson = json_encode($fields);

        $stmt = $conn->prepare("
            INSERT INTO enquiries (id, source, name, contact, email, status, submitted_data, created_at, updated_at)
            VALUES (:id, :source, :name, :contact, :email, 'Not Contacted', :fields::jsonb, NOW(), NOW())
            RETURNING *
        ");
        $stmt->execute([
            ':id' => $id,
            ':source' => $source,
            ':name' => $name,
            ':contact' => $contact,
            ':email' => $email,
            ':fields' => $fieldsJson,
        ]);
        $saved = $stmt->fetch(PDO::FETCH_ASSOC);

        echo json_encode([
            'success' => true,
            'message' => 'Enquiry submitted successfully.',
            'enquiry' => formatEnquiryRow($saved),
        ]);
        exit;
    }

    if ($method === 'PATCH') {
        $id = isset($_GET['id']) ? trim($_GET['id']) : '';
        if ($id === '') {
            http_response_code(400);
            echo json_encode(['error' => 'Enquiry ID is required.']);
            exit;
        }

        $raw = file_get_contents('php://input');
        $data = json_decode($raw, true) ?: [];

        $status = isset($data['status']) ? trim($data['status']) : 'Follow Up';
        $remarks = isset($data['remarks']) ? trim($data['remarks']) : '';
        $firstContactedAt = !empty($data['first_contacted_at']) ? trim($data['first_contacted_at']) : null;
        $nextFollowUpAt = !empty($data['next_follow_up_at']) ? trim($data['next_follow_up_at']) : null;

        $stmt = $conn->prepare("
            UPDATE enquiries
            SET status = :status,
                first_contacted_at = COALESCE(:first_contacted_at, first_contacted_at),
                next_follow_up_at = :next_follow_up_at,
                last_follow_up_at = NOW(),
                updated_at = NOW()
            WHERE id = :id
            RETURNING *
        ");
        $stmt->execute([
            ':id' => $id,
            ':status' => $status,
            ':first_contacted_at' => $firstContactedAt,
            ':next_follow_up_at' => $nextFollowUpAt,
        ]);
        $updated = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$updated) {
            http_response_code(404);
            echo json_encode(['error' => 'Enquiry not found.']);
            exit;
        }

        if ($remarks !== '' || $nextFollowUpAt !== null) {
            $fid = uniqid('fu_', true);
            $fStmt = $conn->prepare("
                INSERT INTO follow_ups (id, enquiry_id, status, remarks, next_follow_up_at, created_at)
                VALUES (:id, :enquiry_id, :status, :remarks, :next_follow_up_at, NOW())
            ");
            $fStmt->execute([
                ':id' => $fid,
                ':enquiry_id' => $id,
                ':status' => $status,
                ':remarks' => $remarks,
                ':next_follow_up_at' => $nextFollowUpAt,
            ]);
        }

        $fAll = $conn->prepare("SELECT * FROM follow_ups WHERE enquiry_id = :id ORDER BY created_at ASC");
        $fAll->execute([':id' => $id]);

        echo json_encode([
            'enquiry' => formatEnquiryRow($updated),
            'followUps' => $fAll->fetchAll(PDO::FETCH_ASSOC),
        ]);
        exit;
    }

    if ($method === 'DELETE') {
        $id = isset($_GET['id']) ? trim($_GET['id']) : '';
        if ($id === '') {
            http_response_code(400);
            echo json_encode(['error' => 'Enquiry ID is required.']);
            exit;
        }
        $stmt = $conn->prepare("DELETE FROM enquiries WHERE id = :id");
        $stmt->execute([':id' => $id]);
        echo json_encode(['success' => true, 'deleted' => $id]);
        exit;
    }

    http_response_code(405);
    echo json_encode(['error' => 'Method not allowed.']);
} catch (Exception $e) {
    http_response_code(500);
    echo json_encode(['error' => 'Database error: ' . $e->getMessage()]);
}
?>
