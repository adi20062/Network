<?php

declare(strict_types=1);

/**
 * Owner-controlled CLI script to provision the initial SUPER_ADMIN account safely.
 * Usage:
 *   php backend/scripts/provision_super_admin.php --email=owner@domain.com --username=superadmin --name="Platform Owner" --password="StrongPassword123!"
 */

if (PHP_SAPI !== 'cli') {
    fwrite(STDERR, "This script may only be executed from the command line.\n");
    exit(1);
}

require_once __DIR__ . '/../src/Core/Env.php';
require_once __DIR__ . '/../src/Core/Database.php';

use App\Core\Database;
use App\Core\Env;

Env::load(__DIR__ . '/../.env');
$config = require __DIR__ . '/../config/config.php';
Database::configure($config['db']);
$pdo = Database::connection();

$opts = getopt('', ['email:', 'username:', 'name:', 'password:']);
$email = strtolower(trim((string) ($opts['email'] ?? '')));
$username = trim((string) ($opts['username'] ?? ''));
$name = trim((string) ($opts['name'] ?? 'Platform Super Admin'));
$password = (string) ($opts['password'] ?? '');

if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    fwrite(STDERR, "Error: Valid --email is required.\n");
    exit(1);
}
if (!preg_match('/^[a-zA-Z0-9_]{3,40}$/', $username)) {
    fwrite(STDERR, "Error: Valid --username (3-40 alphanumeric/underscore) is required.\n");
    exit(1);
}
if (strlen($password) < 12 || !preg_match('/[A-Z]/', $password) || !preg_match('/[a-z]/', $password) || !preg_match('/\d/', $password)) {
    fwrite(STDERR, "Error: --password must be at least 12 characters with uppercase, lowercase, and numeric characters.\n");
    exit(1);
}

$roleStmt = $pdo->prepare("SELECT id FROM admin_roles WHERE name = 'SUPER_ADMIN' LIMIT 1");
$roleStmt->execute();
$roleId = (int) $roleStmt->fetchColumn();
if ($roleId <= 0) {
    fwrite(STDERR, "Error: SUPER_ADMIN role not found. Run backend/scripts/migrate.php first.\n");
    exit(1);
}

$uuidBytes = random_bytes(16);
$uuidBytes[6] = chr((ord($uuidBytes[6]) & 0x0f) | 0x40);
$uuidBytes[8] = chr((ord($uuidBytes[8]) & 0x3f) | 0x80);
$uuid = vsprintf('%s%s-%s-%s-%s-%s%s%s', str_split(bin2hex($uuidBytes), 4));
$hash = password_hash($password, PASSWORD_DEFAULT);

$existingStmt = $pdo->prepare('SELECT id FROM admin_accounts WHERE email = :email OR LOWER(username) = LOWER(:uname) LIMIT 1');
$existingStmt->execute(['email' => $email, 'uname' => $username]);
$existingId = $existingStmt->fetchColumn();

if ($existingId) {
    $pdo->prepare(
        "UPDATE admin_accounts
         SET full_name = :fn, password_hash = :hash, role_id = :rid, status = 'active',
             failed_login_attempts = 0, locked_until = NULL, password_changed_at = NOW()
         WHERE id = :id"
    )->execute([
        'fn' => $name,
        'hash' => $hash,
        'rid' => $roleId,
        'id' => (int) $existingId,
    ]);
    echo "Updated existing SUPER_ADMIN account (ID: {$existingId}, Email: {$email}).\n";
} else {
    $pdo->prepare(
        "INSERT INTO admin_accounts (uuid, full_name, username, email, password_hash, role_id, status, password_changed_at)
         VALUES (:uuid, :fn, :uname, :email, :hash, :rid, 'active', NOW())"
    )->execute([
        'uuid' => $uuid,
        'fn' => $name,
        'uname' => $username,
        'email' => $email,
        'hash' => $hash,
        'rid' => $roleId,
    ]);
    $newId = (int) $pdo->lastInsertId();
    echo "Provisioned new SUPER_ADMIN account (ID: {$newId}, Email: {$email}).\n";
}
