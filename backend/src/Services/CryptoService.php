<?php

declare(strict_types=1);

namespace App\Services;

use RuntimeException;

/**
 * Provides authenticated AES-256-GCM encryption for TOTP secrets and RFC 6238 TOTP generation/verification.
 */
final class CryptoService
{
    private const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

    private static function deriveAppKey(string $rawKey): string
    {
        if (strlen($rawKey) < 16) {
            throw new RuntimeException('Server APP_KEY is not properly configured.');
        }
        return hash('sha256', $rawKey, true);
    }

    public static function encryptSecret(string $plaintext, string $appKey): string
    {
        $key = self::deriveAppKey($appKey);
        $iv = random_bytes(12);
        $tag = '';
        $ciphertext = openssl_encrypt($plaintext, 'aes-256-gcm', $key, OPENSSL_RAW_DATA, $iv, $tag);
        if ($ciphertext === false || $tag === '') {
            throw new RuntimeException('Failed to encrypt secret.');
        }
        return base64_encode($iv . $tag . $ciphertext);
    }

    public static function decryptSecret(string $encoded, string $appKey): string
    {
        $key = self::deriveAppKey($appKey);
        $blob = base64_decode($encoded, true);
        if ($blob === false || strlen($blob) < 29) {
            throw new RuntimeException('Corrupted encrypted secret payload.');
        }
        $iv = substr($blob, 0, 12);
        $tag = substr($blob, 12, 16);
        $ciphertext = substr($blob, 28);
        $plain = openssl_decrypt($ciphertext, 'aes-256-gcm', $key, OPENSSL_RAW_DATA, $iv, $tag);
        if ($plain === false) {
            throw new RuntimeException('Failed to decrypt secret.');
        }
        return $plain;
    }

    public static function generateTotpSecret(int $bytes = 20): string
    {
        return self::base32Encode(random_bytes($bytes));
    }

    public static function buildOtpAuthUri(string $issuer, string $accountLabel, string $secret): string
    {
        return sprintf(
            'otpauth://totp/%s:%s?secret=%s&issuer=%s&algorithm=SHA1&digits=6&period=30',
            rawurlencode($issuer),
            rawurlencode($accountLabel),
            rawurlencode($secret),
            rawurlencode($issuer)
        );
    }

    public static function getTotpCode(string $base32Secret, ?int $timestamp = null): string
    {
        $key = self::base32Decode($base32Secret);
        $timeSlice = (int) floor(($timestamp ?? time()) / 30);
        $timeBytes = pack('N*', 0) . pack('N*', $timeSlice);
        $hash = hash_hmac('sha1', $timeBytes, $key, true);
        $offset = ord($hash[19]) & 0x0f;
        $binary =
            ((ord($hash[$offset]) & 0x7f) << 24) |
            ((ord($hash[$offset + 1]) & 0xff) << 16) |
            ((ord($hash[$offset + 2]) & 0xff) << 8) |
            (ord($hash[$offset + 3]) & 0xff);
        $otp = $binary % 1_000_000;
        return str_pad((string) $otp, 6, '0', STR_PAD_LEFT);
    }

    public static function verifyTotp(string $base32Secret, string $code, int $window = 1): bool
    {
        $clean = preg_replace('/\s+/', '', trim($code));
        if (!preg_match('/^\d{6}$/', (string) $clean)) {
            return false;
        }
        $now = time();
        for ($i = -$window; $i <= $window; $i++) {
            $expected = self::getTotpCode($base32Secret, $now + ($i * 30));
            if (hash_equals($expected, (string) $clean)) {
                return true;
            }
        }
        return false;
    }

    public static function base32Encode(string $data): string
    {
        $binary = '';
        foreach (str_split($data) as $char) {
            $binary .= str_pad(decbin(ord($char)), 8, '0', STR_PAD_LEFT);
        }
        $chunks = str_split($binary, 5);
        $encoded = '';
        foreach ($chunks as $chunk) {
            $chunk = str_pad($chunk, 5, '0', STR_PAD_RIGHT);
            $encoded .= self::BASE32_ALPHABET[bindec($chunk)];
        }
        return $encoded;
    }

    public static function base32Decode(string $base32): string
    {
        $clean = strtoupper(preg_replace('/[^A-Z2-7]/', '', $base32) ?? '');
        $binary = '';
        foreach (str_split($clean) as $char) {
            $pos = strpos(self::BASE32_ALPHABET, $char);
            if ($pos !== false) {
                $binary .= str_pad(decbin($pos), 5, '0', STR_PAD_LEFT);
            }
        }
        $bytes = str_split($binary, 8);
        $out = '';
        foreach ($bytes as $byte) {
            if (strlen($byte) === 8) {
                $out .= chr((int) bindec($byte));
            }
        }
        return $out;
    }
}
