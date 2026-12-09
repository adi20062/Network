<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Core\AuthContext;
use App\Core\Database;
use App\Core\Request;
use App\Core\Response;
use PDO;

/**
 * Manages authenticated and guest cookie consent preferences in MySQL.
 */
final class CookieConsentController
{
    public const POLICY_VERSION = '2026-12-01';
    private const COOKIE_NAME = 'NPE_CONSENT_ID';
    private const COOKIE_TTL_SECONDS = 15552000; // 180 days

    public static function show(Request $request): void
    {
        $pdo = Database::connection();
        $userId = AuthContext::id();
        $tokenHash = self::readGuestTokenHash();

        $row = null;
        if ($userId !== null) {
            $stmt = $pdo->prepare('SELECT * FROM cookie_consents WHERE user_id = :uid LIMIT 1');
            $stmt->execute(['uid' => $userId]);
            $row = $stmt->fetch(PDO::FETCH_ASSOC) ?: null;
        }
        if ($row === null && $tokenHash !== null) {
            $stmt = $pdo->prepare('SELECT * FROM cookie_consents WHERE consent_token_hash = :th LIMIT 1');
            $stmt->execute(['th' => $tokenHash]);
            $row = $stmt->fetch(PDO::FETCH_ASSOC) ?: null;
        }

        if ($row === null) {
            Response::ok('No cookie consent recorded yet.', [
                'has_consent' => false,
                'needs_renewal' => true,
                'policy_version' => self::POLICY_VERSION,
                'consent' => self::defaultConsentPayload(),
            ]);
        }

        $needsRenewal = ((string) ($row['policy_version'] ?? '')) !== self::POLICY_VERSION;
        Response::ok('Cookie consent retrieved.', [
            'has_consent' => !$needsRenewal,
            'needs_renewal' => $needsRenewal,
            'policy_version' => self::POLICY_VERSION,
            'consent' => self::formatRow($row),
        ]);
    }

    public static function store(Request $request): void
    {
        $data = $request->body();
        $action = strtolower(trim((string) ($data['consent_action'] ?? 'custom')));
        if (!in_array($action, ['accept_all', 'reject_optional', 'custom'], true)) {
            Response::error('Invalid consent_action. Expected accept_all, reject_optional, or custom.', 422);
        }

        if ($action === 'accept_all') {
            $analytics = 1;
            $functional = 1;
        } elseif ($action === 'reject_optional') {
            $analytics = 0;
            $functional = 0;
        } else {
            $analytics = filter_var($data['analytics_enabled'] ?? false, FILTER_VALIDATE_BOOLEAN) ? 1 : 0;
            $functional = filter_var($data['functional_enabled'] ?? false, FILTER_VALIDATE_BOOLEAN) ? 1 : 0;
        }

        $pdo = Database::connection();
        $userId = AuthContext::id();
        $tokenHash = null;

        if ($userId === null) {
            $rawToken = self::readRawGuestToken() ?: bin2hex(random_bytes(32));
            self::setGuestCookie($rawToken, self::COOKIE_TTL_SECONDS);
            $tokenHash = hash('sha256', $rawToken);
        }

        if ($userId !== null) {
            $stmt = $pdo->prepare(
                'INSERT INTO cookie_consents (user_id, consent_token_hash, essential_enabled, analytics_enabled, functional_enabled, marketing_enabled, policy_version, consent_action)
                 VALUES (:uid, NULL, 1, :an, :fn, 0, :pv, :act)
                 ON DUPLICATE KEY UPDATE
                    essential_enabled = 1,
                    analytics_enabled = VALUES(analytics_enabled),
                    functional_enabled = VALUES(functional_enabled),
                    marketing_enabled = 0,
                    policy_version = VALUES(policy_version),
                    consent_action = VALUES(consent_action),
                    updated_at = NOW()'
            );
            $stmt->execute([
                'uid' => $userId,
                'an' => $analytics,
                'fn' => $functional,
                'pv' => self::POLICY_VERSION,
                'act' => $action,
            ]);
            $fetch = $pdo->prepare('SELECT * FROM cookie_consents WHERE user_id = :uid LIMIT 1');
            $fetch->execute(['uid' => $userId]);
        } else {
            $stmt = $pdo->prepare(
                'INSERT INTO cookie_consents (user_id, consent_token_hash, essential_enabled, analytics_enabled, functional_enabled, marketing_enabled, policy_version, consent_action)
                 VALUES (NULL, :th, 1, :an, :fn, 0, :pv, :act)
                 ON DUPLICATE KEY UPDATE
                    essential_enabled = 1,
                    analytics_enabled = VALUES(analytics_enabled),
                    functional_enabled = VALUES(functional_enabled),
                    marketing_enabled = 0,
                    policy_version = VALUES(policy_version),
                    consent_action = VALUES(consent_action),
                    updated_at = NOW()'
            );
            $stmt->execute([
                'th' => $tokenHash,
                'an' => $analytics,
                'fn' => $functional,
                'pv' => self::POLICY_VERSION,
                'act' => $action,
            ]);
            $fetch = $pdo->prepare('SELECT * FROM cookie_consents WHERE consent_token_hash = :th LIMIT 1');
            $fetch->execute(['th' => $tokenHash]);
        }

        $row = $fetch->fetch(PDO::FETCH_ASSOC);
        Response::ok('Cookie preferences saved.', [
            'has_consent' => true,
            'needs_renewal' => false,
            'policy_version' => self::POLICY_VERSION,
            'consent' => $row ? self::formatRow($row) : self::defaultConsentPayload(),
        ]);
    }

    public static function revoke(Request $request): void
    {
        $pdo = Database::connection();
        $userId = AuthContext::id();
        $tokenHash = self::readGuestTokenHash();

        if ($userId !== null) {
            $pdo->prepare(
                "INSERT INTO cookie_consents (user_id, consent_token_hash, essential_enabled, analytics_enabled, functional_enabled, marketing_enabled, policy_version, consent_action)
                 VALUES (:uid, NULL, 1, 0, 0, 0, :pv, 'revoked')
                 ON DUPLICATE KEY UPDATE
                    analytics_enabled = 0,
                    functional_enabled = 0,
                    marketing_enabled = 0,
                    policy_version = VALUES(policy_version),
                    consent_action = 'revoked',
                    updated_at = NOW()"
            )->execute(['uid' => $userId, 'pv' => self::POLICY_VERSION]);
        } elseif ($tokenHash !== null) {
            $pdo->prepare(
                "UPDATE cookie_consents
                 SET analytics_enabled = 0, functional_enabled = 0, marketing_enabled = 0, policy_version = :pv, consent_action = 'revoked', updated_at = NOW()
                 WHERE consent_token_hash = :th"
            )->execute(['pv' => self::POLICY_VERSION, 'th' => $tokenHash]);
        }

        Response::ok('Optional cookie consent withdrawn.', [
            'has_consent' => true,
            'needs_renewal' => false,
            'policy_version' => self::POLICY_VERSION,
            'consent' => [
                'essential_enabled' => true,
                'analytics_enabled' => false,
                'functional_enabled' => false,
                'marketing_enabled' => false,
                'policy_version' => self::POLICY_VERSION,
                'consent_action' => 'revoked',
                'updated_at' => gmdate('Y-m-d H:i:s'),
            ],
        ]);
    }

    private static function readRawGuestToken(): ?string
    {
        $raw = $_COOKIE[self::COOKIE_NAME] ?? null;
        if (!is_string($raw) || !preg_match('/^[a-f0-9]{64}$/', $raw)) {
            return null;
        }
        return $raw;
    }

    private static function readGuestTokenHash(): ?string
    {
        $raw = self::readRawGuestToken();
        return $raw !== null ? hash('sha256', $raw) : null;
    }

    private static function setGuestCookie(string $value, int $ttl): void
    {
        $isHttps = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
            || ((int) ($_SERVER['SERVER_PORT'] ?? 80) === 443);

        setcookie(self::COOKIE_NAME, $value, [
            'expires' => time() + $ttl,
            'path' => '/',
            'secure' => $isHttps,
            'httponly' => true,
            'samesite' => 'Lax',
        ]);
    }

    private static function formatRow(array $row): array
    {
        return [
            'essential_enabled' => true,
            'analytics_enabled' => (bool) ($row['analytics_enabled'] ?? false),
            'functional_enabled' => (bool) ($row['functional_enabled'] ?? false),
            'marketing_enabled' => false,
            'policy_version' => (string) ($row['policy_version'] ?? self::POLICY_VERSION),
            'consent_action' => (string) ($row['consent_action'] ?? 'reject_optional'),
            'updated_at' => (string) ($row['updated_at'] ?? ''),
        ];
    }

    private static function defaultConsentPayload(): array
    {
        return [
            'essential_enabled' => true,
            'analytics_enabled' => false,
            'functional_enabled' => false,
            'marketing_enabled' => false,
            'policy_version' => self::POLICY_VERSION,
            'consent_action' => null,
            'updated_at' => null,
        ];
    }
}
