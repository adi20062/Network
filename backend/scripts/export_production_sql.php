<?php

declare(strict_types=1);

require_once __DIR__ . '/../src/Core/Env.php';
require_once __DIR__ . '/../src/Core/Database.php';

use App\Core\Database;
use App\Core\Env;

Env::load(__DIR__ . '/../.env');
$pdo = Database::connection();

$tables = $pdo->query('SHOW TABLES')->fetchAll(PDO::FETCH_COLUMN) ?: [];
sort($tables);

$schemaOut = "-- ============================================================================\n";
$schemaOut .= "-- NETPROTOCOL EXPLORER PRO — Production MySQL/MariaDB Schema (All " . count($tables) . " Tables)\n";
$schemaOut .= "-- Compatible with InfinityFree Shared Hosting (phpMyAdmin / MySQL 8+ / MariaDB 10.4+)\n";
$schemaOut .= "-- No CREATE DATABASE, USE, DEFINER, TRIGGER, or TEMPORARY TABLE statements.\n";
$schemaOut .= "-- ============================================================================\n\n";
$schemaOut .= "SET SQL_MODE = \"NO_AUTO_VALUE_ON_ZERO\";\n";
$schemaOut .= "SET NAMES utf8mb4;\n";
$schemaOut .= "SET FOREIGN_KEY_CHECKS = 0;\n\n";

foreach ($tables as $table) {
    $row = $pdo->query("SHOW CREATE TABLE `{$table}`")->fetch(PDO::FETCH_ASSOC);
    $ddl = (string) ($row['Create Table'] ?? '');
    if ($ddl === '') {
        continue;
    }
    $ddl = preg_replace('/\bAUTO_INCREMENT=\d+\s*/i', '', $ddl) ?? $ddl;
    $ddl = preg_replace('/^CREATE TABLE\s+/i', 'CREATE TABLE IF NOT EXISTS ', $ddl) ?? $ddl;
    $schemaOut .= "-- --------------------------------------------------------\n";
    $schemaOut .= "-- Table structure for `{$table}`\n";
    $schemaOut .= "-- --------------------------------------------------------\n";
    $schemaOut .= $ddl . ";\n\n";
}

$schemaOut .= "SET FOREIGN_KEY_CHECKS = 1;\n";

$dbDir = dirname(__DIR__, 2) . '/database';
$backupDir = $dbDir . '/backups';
if (!is_dir($backupDir)) {
    mkdir($backupDir, 0755, true);
}

file_put_contents($dbDir . '/production_schema.sql', $schemaOut);

// Export clean public curriculum + RBAC seed backup (zero PII, zero user passwords, zero API keys)
$seedTables = [
    'roles',
    'permissions',
    'role_permissions',
    'categories',
    'protocols',
    'languages',
    'technologies',
    'tools',
    'projects',
    'exam_categories',
    'exam_questions',
    'exam_options',
    'bitcoin_lessons',
    'ai_settings',
];

$seedOut = "-- ============================================================================\n";
$seedOut .= "-- NETPROTOCOL EXPLORER PRO — Production Curriculum & RBAC Seed Backup\n";
$seedOut .= "-- Zero user PII, zero session tokens, zero API keys.\n";
$seedOut .= "-- Import AFTER database/production_schema.sql in InfinityFree phpMyAdmin.\n";
$seedOut .= "-- ============================================================================\n\n";
$seedOut .= "SET NAMES utf8mb4;\n";
$seedOut .= "SET FOREIGN_KEY_CHECKS = 0;\n\n";

$exportedRows = 0;
foreach ($seedTables as $tbl) {
    if (!in_array($tbl, $tables, true)) {
        continue;
    }
    $rows = $pdo->query("SELECT * FROM `{$tbl}`")->fetchAll(PDO::FETCH_ASSOC) ?: [];
    if (empty($rows)) {
        continue;
    }

    $seedOut .= "-- Seed data for `{$tbl}` (" . count($rows) . " rows)\n";
    $cols = array_keys($rows[0]);
    $colList = implode(', ', array_map(static fn ($c) => "`{$c}`", $cols));

    foreach (array_chunk($rows, 50) as $chunk) {
        $valuesSql = [];
        foreach ($chunk as $r) {
            // Never export encrypted AI keys in curriculum backup
            if ($tbl === 'ai_settings' && ($r['setting_key'] ?? '') === 'ai_api_key_enc') {
                $r['setting_value'] = '';
            }
            $vals = [];
            foreach ($cols as $c) {
                $v = $r[$c];
                if ($v === null) {
                    $vals[] = 'NULL';
                } elseif (is_int($v) || is_float($v)) {
                    $vals[] = (string) $v;
                } else {
                    $vals[] = $pdo->quote((string) $v);
                }
            }
            $valuesSql[] = '(' . implode(', ', $vals) . ')';
            $exportedRows++;
        }
        $seedOut .= "INSERT IGNORE INTO `{$tbl}` ({$colList}) VALUES\n" . implode(",\n", $valuesSql) . ";\n\n";
    }
}

$seedOut .= "SET FOREIGN_KEY_CHECKS = 1;\n";
file_put_contents($backupDir . '/production_seed_curriculum.sql', $seedOut);

echo "SCHEMA_TABLES=" . count($tables) . " SCHEMA_BYTES=" . strlen($schemaOut) . PHP_EOL;
echo "SEED_ROWS={$exportedRows} SEED_BYTES=" . strlen($seedOut) . PHP_EOL;
