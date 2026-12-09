<?php

declare(strict_types=1);

namespace App\Services;

use App\Core\Database;
use App\Core\Request;
use PDO;

/**
 * Server-side Google OAuth 2.0 (Authorization Code + PKCE + State + Nonce + RS256 ID Token JWKS verification).
 */
final class GoogleOAuthService
{
    public static function isConfigured(array $cfg): bool
    {
        return !empty($cfg['client_id']) && !empty($cfg['client_secret']) && !empty($cfg['redirect_uri']);
    }

    public static function buildAuthorizationUrl(array $cfg): string
    {
        $state = bin2hex(random_bytes(24));
        $nonce = bin2hex(random_bytes(24));
        $verifier = rtrim(strtr(base64_encode(random_bytes(32)), '+/', '-_'), '=');
        $challenge = rtrim(strtr(base64_encode(hash('sha256', $verifier, true)), '+/', '-_'), '=');

        $_SESSION['oauth_google'] = [
            'state' => $state,
            'nonce' => $nonce,
            'code_verifier' => $verifier,
            'expires_at' => time() + 600,
        ];

        $params = [
            'client_id' => $cfg['client_id'],
            'redirect_uri' => $cfg['redirect_uri'],
            'response_type' => 'code',
            'scope' => 'openid email profile',
            'state' => $state,
            'nonce' => $nonce,
            'code_challenge' => $challenge,
            'code_challenge_method' => 'S256',
            'access_type' => 'online',
            'prompt' => 'select_account',
        ];

        return 'https://accounts.google.com/o/oauth2/v2/auth?' . http_build_query($params, '', '&', PHP_QUERY_RFC3986);
    }

    public static function exchangeCodeForTokens(array $cfg, string $code, string $verifier): array
    {
        if (!function_exists('curl_init')) {
            throw new \RuntimeException('Outbound cURL extension is unavailable on this PHP server.');
        }
        $ch = curl_init('https://oauth2.googleapis.com/token');
        if ($ch === false) {
            throw new \RuntimeException('Failed to initialize HTTP client for Google OAuth token exchange.');
        }

        curl_setopt_array($ch, [
            CURLOPT_POST => true,
            CURLOPT_POSTFIELDS => http_build_query([
                'code' => $code,
                'client_id' => $cfg['client_id'],
                'client_secret' => $cfg['client_secret'],
                'redirect_uri' => $cfg['redirect_uri'],
                'grant_type' => 'authorization_code',
                'code_verifier' => $verifier,
            ]),
            CURLOPT_HTTPHEADER => ['Accept: application/json', 'Content-Type: application/x-www-form-urlencoded'],
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 15,
        ]);

        $raw = curl_exec($ch);
        $httpCode = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $err = curl_error($ch);
        curl_close($ch);

        if ($raw === false || $httpCode !== 200) {
            throw new \RuntimeException('Google token exchange failed.' . ($err ? " ({$err})" : " (HTTP {$httpCode})"));
        }

        $data = json_decode((string) $raw, true);
        if (!is_array($data) || empty($data['id_token'])) {
            throw new \RuntimeException('Google token response did not include a valid id_token.');
        }
        return $data;
    }

    /**
     * Verifies a Google RS256 ID Token cryptographically against Google's JWK public keys,
     * checking signature, issuer, audience, expiry, nonce, and verified email status.
     */
    public static function verifyIdToken(
        string $idToken,
        string $expectedClientId,
        ?string $expectedNonce = null,
        ?array $jwksOverride = null
    ): array {
        $parts = explode('.', $idToken);
        if (count($parts) !== 3) {
            throw new \RuntimeException('Malformed Google ID token.');
        }
        [$hdrB64, $payB64, $sigB64] = $parts;

        $header = json_decode(self::b64UrlDecode($hdrB64), true);
        $claims = json_decode(self::b64UrlDecode($payB64), true);
        $signature = self::b64UrlDecode($sigB64);

        if (!is_array($header) || !is_array($claims) || $signature === '') {
            throw new \RuntimeException('Invalid Google ID token encoding.');
        }
        if (($header['alg'] ?? '') !== 'RS256' || empty($header['kid'])) {
            throw new \RuntimeException('Unsupported Google ID token signing algorithm.');
        }

        $jwks = $jwksOverride ?? self::fetchGoogleJwks();
        $jwk = null;
        foreach ($jwks['keys'] ?? [] as $candidate) {
            if (($candidate['kid'] ?? '') === $header['kid']) {
                $jwk = $candidate;
                break;
            }
        }
        if (!$jwk || empty($jwk['n']) || empty($jwk['e'])) {
            throw new \RuntimeException('Matching Google public key (kid) was not found.');
        }

        $pem = self::rsaJwkToPem((string) $jwk['n'], (string) $jwk['e']);
        $pubKey = openssl_pkey_get_public($pem);
        if ($pubKey === false) {
            throw new \RuntimeException('Unable to parse Google RSA public key.');
        }

        $verified = openssl_verify("{$hdrB64}.{$payB64}", $signature, $pubKey, OPENSSL_ALGO_SHA256);
        if ($verified !== 1) {
            throw new \RuntimeException('Invalid Google ID token cryptographic signature.');
        }

        $now = time();
        $iss = (string) ($claims['iss'] ?? '');
        if (!in_array($iss, ['accounts.google.com', 'https://accounts.google.com'], true)) {
            throw new \RuntimeException('Invalid Google token issuer.');
        }
        if ((string) ($claims['aud'] ?? '') !== $expectedClientId) {
            throw new \RuntimeException('Google token audience mismatch.');
        }
        if ((int) ($claims['exp'] ?? 0) <= $now) {
            throw new \RuntimeException('Google ID token has expired.');
        }
        if (isset($claims['iat']) && (int) $claims['iat'] > $now + 300) {
            throw new \RuntimeException('Google ID token issued-at timestamp is invalid.');
        }
        if ($expectedNonce !== null && !hash_equals($expectedNonce, (string) ($claims['nonce'] ?? ''))) {
            throw new \RuntimeException('Google ID token nonce mismatch.');
        }
        if (empty($claims['sub']) || empty($claims['email']) || empty($claims['email_verified'])) {
            throw new \RuntimeException('Google account must have a verified primary email address.');
        }

        return [
            'sub' => (string) $claims['sub'],
            'email' => strtolower(trim((string) $claims['email'])),
            'full_name' => trim((string) ($claims['name'] ?? explode('@', (string) $claims['email'])[0])),
            'picture' => isset($claims['picture']) ? (string) $claims['picture'] : null,
            'email_verified' => true,
        ];
    }

    /**
     * Safely resolves or provisions an authenticated local/hybrid/google account without account takeover.
     */
    public static function resolveOrProvisionUser(array $profile, Request $request): array
    {
        $pdo = Database::connection();
        $sub = $profile['sub'];
        $email = $profile['email'];

        // 1. Lookup by verified immutable Google subject ID
        $stmt = $pdo->prepare('SELECT * FROM users WHERE google_sub = :sub LIMIT 1');
        $stmt->execute(['sub' => $sub]);
        $existingBySub = $stmt->fetch(PDO::FETCH_ASSOC);

        if ($existingBySub) {
            if (($existingBySub['account_status'] ?? 'active') !== 'active' && ($existingBySub['account_status'] ?? '') !== 'pending_verification') {
                throw new \RuntimeException('Account is suspended or disabled.');
            }
            $pdo->prepare(
                "UPDATE users SET
                    full_name = COALESCE(NULLIF(:fn, ''), full_name),
                    avatar_url = COALESCE(avatar_url, :pic),
                    email_verified_at = COALESCE(email_verified_at, NOW()),
                    status = 'active',
                    account_status = 'active'
                 WHERE id = :id"
            )->execute([
                'fn' => $profile['full_name'],
                'pic' => $profile['picture'],
                'id' => (int) $existingBySub['id'],
            ]);
            return ['user_id' => (int) $existingBySub['id'], 'is_new' => false];
        }

        // 2. Check existing account by verified email (safe linking only when no conflicting google_sub exists)
        $normEmail = PendingRegistrationService::normalizeEmail($email);
        $eStmt = $pdo->prepare('SELECT * FROM users WHERE normalized_email = :email LIMIT 1');
        $eStmt->execute(['email' => $normEmail]);
        $existingByEmail = $eStmt->fetch(PDO::FETCH_ASSOC);

        if ($existingByEmail) {
            if (!empty($existingByEmail['google_sub']) && $existingByEmail['google_sub'] !== $sub) {
                AuditService::recordSecurityEvent((int) $existingByEmail['id'], 'oauth.sub_mismatch_blocked', 'critical', 'Blocked conflicting Google sub link attempt.', $request);
                throw new \RuntimeException('This email is already linked to a different Google identity.');
            }
            if (in_array($existingByEmail['account_status'] ?? '', ['suspended', 'disabled', 'deleted'], true)) {
                throw new \RuntimeException('This account is suspended or unavailable.');
            }

            $provider = !empty($existingByEmail['password_hash']) ? 'hybrid' : 'google';
            $pdo->prepare(
                "UPDATE users SET
                    google_sub = :sub,
                    auth_provider = :prov,
                    avatar_url = COALESCE(avatar_url, :pic),
                    email_verified_at = COALESCE(email_verified_at, NOW()),
                    status = 'active',
                    account_status = 'active'
                 WHERE id = :id"
            )->execute([
                'sub' => $sub,
                'prov' => $provider,
                'pic' => $profile['picture'],
                'id' => (int) $existingByEmail['id'],
            ]);
            AuditService::recordAudit((int) $existingByEmail['id'], (int) $existingByEmail['id'], 'auth.google_linked', 'Linked Google OAuth to verified account', 'success', $request);
            return ['user_id' => (int) $existingByEmail['id'], 'is_new' => false];
        }

        // 3. Provision new verified Student account via Google OAuth
        $baseUser = preg_replace('/[^a-z0-9_]/', '_', strtolower(explode('@', $email)[0])) ?: 'learner';
        $baseUser = substr($baseUser, 0, 28);
        $username = $baseUser . '_' . substr(bin2hex(random_bytes(3)), 0, 5);
        $uuid = AuthService::generateUuidV4();

        $pdo->beginTransaction();
        try {
            $ins = $pdo->prepare(
                "INSERT INTO users (uuid, full_name, username, email, password_hash, google_sub, auth_provider, avatar_url, status, account_status, email_verified_at, terms_accepted_at)
                 VALUES (:uuid, :fn, :un, :email, NULL, :sub, 'google', :pic, 'active', 'active', NOW(), NOW())"
            );
            $ins->execute([
                'uuid' => $uuid,
                'fn' => mb_substr($profile['full_name'], 0, 120),
                'un' => $username,
                'email' => $email,
                'sub' => $sub,
                'pic' => $profile['picture'] ? mb_substr($profile['picture'], 0, 250) : null,
            ]);
            $newId = (int) $pdo->lastInsertId();

            $roleId = (int) ($pdo->query("SELECT id FROM roles WHERE name = 'student' LIMIT 1")->fetchColumn() ?: 2);
            $pdo->prepare('INSERT INTO user_roles (user_id, role_id) VALUES (:uid, :rid)')
                ->execute(['uid' => $newId, 'rid' => $roleId]);
            $pdo->prepare('INSERT INTO user_settings (user_id) VALUES (:uid)')->execute(['uid' => $newId]);
            $pdo->prepare(
                'INSERT INTO notifications (user_id, title, message, type, action_url)
                 VALUES (:uid, :title, :msg, "success", "/protocols")'
            )->execute([
                'uid' => $newId,
                'title' => 'Welcome to NETPROTOCOL EXPLORER',
                'msg' => 'Your Google account is connected cleanly. Start exploring 40+ protocols and 14 interactive simulators.',
            ]);
            // Remove any unverified temporary pending registration for this Google-verified email
            $pdo->prepare('DELETE FROM pending_registrations WHERE normalized_email = :email')
                ->execute(['email' => $normEmail]);
            $pdo->commit();
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }

        AuditService::recordAudit($newId, $newId, 'auth.google_registered', 'Provisioned Google OAuth account', 'success', $request);
        return ['user_id' => $newId, 'is_new' => true];
    }

    private static function fetchGoogleJwks(): array
    {
        $ch = curl_init('https://www.googleapis.com/oauth2/v3/certs');
        if ($ch === false) {
            throw new \RuntimeException('Failed to initialize HTTP client for Google JWKS.');
        }
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 10,
            CURLOPT_HTTPHEADER => ['Accept: application/json'],
        ]);
        $raw = curl_exec($ch);
        $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);

        $jwks = ($raw !== false && $code === 200) ? json_decode((string) $raw, true) : null;
        if (!is_array($jwks) || empty($jwks['keys'])) {
            throw new \RuntimeException('Unable to retrieve Google JWKS public certificates.');
        }
        return $jwks;
    }

    public static function rsaJwkToPem(string $nB64Url, string $eB64Url): string
    {
        $mod = self::b64UrlDecode($nB64Url);
        $exp = self::b64UrlDecode($eB64Url);
        if (ord($mod[0]) > 0x7f) {
            $mod = "\x00" . $mod;
        }
        if (ord($exp[0]) > 0x7f) {
            $exp = "\x00" . $exp;
        }

        $modDer = "\x02" . self::derLength(strlen($mod)) . $mod;
        $expDer = "\x02" . self::derLength(strlen($exp)) . $exp;
        $rsaSeq = "\x30" . self::derLength(strlen($modDer . $expDer)) . $modDer . $expDer;
        $bitString = "\x03" . self::derLength(strlen($rsaSeq) + 1) . "\x00" . $rsaSeq;
        // OID rsaEncryption (1.2.840.113549.1.1.1) + NULL
        $algId = "\x30\x0d\x06\x09\x2a\x86\x48\x86\xf7\x0d\x01\x01\x01\x05\x00";
        $spki = "\x30" . self::derLength(strlen($algId . $bitString)) . $algId . $bitString;

        return "-----BEGIN PUBLIC KEY-----\n"
            . chunk_split(base64_encode($spki), 64, "\n")
            . "-----END PUBLIC KEY-----\n";
    }

    private static function derLength(int $len): string
    {
        if ($len < 128) {
            return chr($len);
        }
        $bytes = ltrim(pack('N', $len), "\x00");
        return chr(0x80 | strlen($bytes)) . $bytes;
    }

    private static function b64UrlDecode(string $data): string
    {
        $rem = strlen($data) % 4;
        if ($rem > 0) {
            $data .= str_repeat('=', 4 - $rem);
        }
        return (string) base64_decode(strtr($data, '-_', '+/'));
    }
}
