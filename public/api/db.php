<?php
/**
 * Database Connection for SJR Public School Rajajinagar
 * Domain: sjrpsraj.sjres.edu.in
 * Database Engine: PostgreSQL 14 (Port 5432)
 */

function tryOpenCon()
{
    $dbhost = getenv("PGHOST") ?: (getenv("DB_HOST") ?: "127.0.0.1");
    $dbport = getenv("PGPORT") ?: "5432";
    $dbuser = getenv("PGUSER") ?: "sjrsr258_sjrpsraj";
    $dbpass = getenv("PGPASSWORD") ?: "+7v#qvBj9Y*!L9-N&S";
    $dbname = getenv("PGDATABASE") ?: "sjrsr258_sjrpsraj";

    if (extension_loaded('pdo_pgsql') || class_exists('PDO')) {
        try {
            $dsn = "pgsql:host={$dbhost};port={$dbport};dbname={$dbname}";
            $conn = new PDO($dsn, $dbuser, $dbpass, [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            ]);
            ensureSchema($conn);
            return $conn;
        } catch (Throwable $e) {
            // Fall through
        }
    }

    if (function_exists('pg_connect')) {
        $connStr = "host={$dbhost} port={$dbport} dbname={$dbname} user={$dbuser} password={$dbpass}";
        $conn = @pg_connect($connStr);
        if ($conn) {
            ensureSchema($conn);
            return $conn;
        }
    }

    return null;
}

function OpenCon()
{
    $conn = tryOpenCon();
    if ($conn) return $conn;

    $dbhost = getenv("PGHOST") ?: (getenv("DB_HOST") ?: "127.0.0.1");
    $dbport = getenv("PGPORT") ?: "5432";
    $dbname = getenv("PGDATABASE") ?: "sjrsr258_sjrpsraj";

    header('HTTP/1.1 500 Internal Server Error');
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode([
        'error' => "Database Connection failed: Unable to connect to PostgreSQL at {$dbhost}:{$dbport} ({$dbname}). Ensure pdo_pgsql or pgsql PHP extension is enabled."
    ]);
    exit;
}

function ensureSchema($conn)
{
    static $checked = false;
    if ($checked) return;
    $checked = true;

    $queries = [
        "CREATE TABLE IF NOT EXISTS enquiries (
            id VARCHAR(64) PRIMARY KEY,
            source VARCHAR(32) NOT NULL DEFAULT 'contact',
            name VARCHAR(255) NOT NULL,
            contact VARCHAR(64) NOT NULL,
            email VARCHAR(255) DEFAULT '',
            status VARCHAR(64) NOT NULL DEFAULT 'Not Contacted',
            first_contacted_at TIMESTAMP WITH TIME ZONE,
            next_follow_up_at TIMESTAMP WITH TIME ZONE,
            last_follow_up_at TIMESTAMP WITH TIME ZONE,
            submitted_data JSONB DEFAULT '{}'::jsonb,
            created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
            updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
        );",
        "CREATE TABLE IF NOT EXISTS follow_ups (
            id VARCHAR(64) PRIMARY KEY,
            enquiry_id VARCHAR(64) NOT NULL REFERENCES enquiries(id) ON DELETE CASCADE,
            status VARCHAR(64) NOT NULL DEFAULT 'Follow Up',
            remarks TEXT DEFAULT '',
            next_follow_up_date VARCHAR(64),
            next_follow_up_at TIMESTAMP WITH TIME ZONE,
            created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
        );",
        "CREATE TABLE IF NOT EXISTS admin_content (
            id VARCHAR(64) PRIMARY KEY,
            type VARCHAR(32) NOT NULL,
            title VARCHAR(255) NOT NULL,
            subtitle VARCHAR(255) DEFAULT '',
            body TEXT DEFAULT '',
            image_url TEXT DEFAULT '',
            category VARCHAR(64) DEFAULT '',
            published_at TIMESTAMP WITH TIME ZONE,
            is_visible BOOLEAN DEFAULT TRUE,
            display_order INTEGER DEFAULT 0,
            fields JSONB DEFAULT '{}'::jsonb,
            created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
            updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
        );",
        "CREATE TABLE IF NOT EXISTS admin_users (
            id VARCHAR(64) PRIMARY KEY,
            email VARCHAR(255) UNIQUE NOT NULL,
            password_hash VARCHAR(255) NOT NULL,
            created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
        );"
    ];

    foreach ($queries as $sql) {
        if ($conn instanceof PDO) {
            $conn->exec($sql);
        } elseif (is_resource($conn)) {
            @pg_query($conn, $sql);
        }
    }
}

function CloseCon($conn)
{
    if ($conn instanceof PDO) {
        $conn = null;
    } elseif (is_resource($conn) && function_exists('pg_close')) {
        @pg_close($conn);
    }
}
?>
