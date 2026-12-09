<?php

declare(strict_types=1);

/**
 * Safe, idempotent SQL migration runner for Netprotocol Explorer Pro.
 * Usage: php backend/scripts/migrate.php
 */

require_once __DIR__ . '/../src/Core/Env.php';
require_once __DIR__ . '/../src/Core/Database.php';

use App\Core\Database;

$config = require __DIR__ . '/../config/config.php';
$dbConfig = $config['db'];

echo "[Netprotocol Migrate] Connecting to MySQL/MariaDB at {$dbConfig['host']}:{$dbConfig['port']}...\n";

$serverPdo = Database::serverConnection($dbConfig);
$dbName = preg_replace('/[^a-zA-Z0-9_]/', '', (string) $dbConfig['name']);
$serverPdo->exec("CREATE DATABASE IF NOT EXISTS `{$dbName}` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
echo "[Netprotocol Migrate] Database `{$dbName}` ready.\n";

Database::configure($dbConfig);
$pdo = Database::connection();

// Ensure schema_migrations table exists before scanning files
$pdo->exec("
    CREATE TABLE IF NOT EXISTS `schema_migrations` (
      `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      `migration` VARCHAR(191) NOT NULL,
      `batch` INT UNSIGNED NOT NULL DEFAULT 1,
      `applied_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (`id`),
      UNIQUE KEY `uk_schema_migrations_name` (`migration`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
");

$applied = $pdo->query('SELECT migration FROM schema_migrations')->fetchAll(PDO::FETCH_COLUMN);
$appliedSet = array_flip($applied);

$currentBatch = (int) $pdo->query('SELECT COALESCE(MAX(batch), 0) FROM schema_migrations')->fetchColumn() + 1;

$migrationsDir = realpath(__DIR__ . '/../../database/migrations');
if ($migrationsDir === false) {
    fwrite(STDERR, "Migrations directory not found.\n");
    exit(1);
}

$files = glob($migrationsDir . DIRECTORY_SEPARATOR . '*.sql');
sort($files);

$ranCount = 0;
foreach ($files as $filePath) {
    $fileName = basename($filePath);
    if (isset($appliedSet[$fileName])) {
        echo "[Skip] {$fileName} already applied.\n";
        continue;
    }

    echo "[Apply] {$fileName}...\n";
    $sql = file_get_contents($filePath);
    if ($sql === false) {
        throw new RuntimeException("Unable to read migration file: {$fileName}");
    }

    // Strip single-line SQL comments and split safely on semicolon line endings
    $lines = preg_split('/\R/', $sql);
    $cleanLines = [];
    foreach ($lines as $line) {
        $trimmed = ltrim($line);
        if (str_starts_with($trimmed, '--')) {
            continue;
        }
        $cleanLines[] = $line;
    }
    $cleanSql = implode("\n", $cleanLines);

    $statements = preg_split('/;\s*(?=\R|$)/', $cleanSql);
    foreach ($statements as $statement) {
        $stmt = trim($statement);
        if ($stmt === '') {
            continue;
        }
        $pdo->exec($stmt);
    }

    $insert = $pdo->prepare('INSERT INTO schema_migrations (migration, batch) VALUES (:migration, :batch)');
    $insert->execute(['migration' => $fileName, 'batch' => $currentBatch]);
    $ranCount++;
    echo "[Done] {$fileName}\n";
}

echo "[Netprotocol Migrate] Completed. {$ranCount} new migration(s) applied.\n";
