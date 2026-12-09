<?php

declare(strict_types=1);

namespace App\Core;

/**
 * Trusted IP resolution and canonical IPv4/IPv6 normalization.
 * Defaults strictly to REMOTE_ADDR and honors X-Forwarded-For ONLY when
 * REMOTE_ADDR matches an explicitly configured trusted proxy IP or CIDR.
 */
final class IpUtils
{
    public static function normalize(?string $ip): ?string
    {
        if (!is_string($ip)) {
            return null;
        }
        $trimmed = trim($ip);
        if ($trimmed === '' || !filter_var($trimmed, FILTER_VALIDATE_IP)) {
            return null;
        }
        $packed = @inet_pton($trimmed);
        if ($packed === false) {
            return null;
        }
        $canonical = @inet_ntop($packed);
        return $canonical !== false ? substr($canonical, 0, 45) : null;
    }

    public static function matchesCidr(string $ip, string $cidrOrIp): bool
    {
        $normIp = self::normalize($ip);
        if ($normIp === null) {
            return false;
        }

        $target = trim($cidrOrIp);
        if (!str_contains($target, '/')) {
            $normTarget = self::normalize($target);
            return $normTarget !== null && $normIp === $normTarget;
        }

        [$subnet, $prefixRaw] = explode('/', $target, 2);
        $normSubnet = self::normalize($subnet);
        if ($normSubnet === null || !is_numeric($prefixRaw)) {
            return false;
        }

        $ipBin = @inet_pton($normIp);
        $subBin = @inet_pton($normSubnet);
        if ($ipBin === false || $subBin === false || strlen($ipBin) !== strlen($subBin)) {
            return false;
        }

        $maxBits = strlen($ipBin) * 8;
        $prefix = max(0, min($maxBits, (int) $prefixRaw));

        $fullBytes = intdiv($prefix, 8);
        $remBits = $prefix % 8;

        if ($fullBytes > 0 && substr($ipBin, 0, $fullBytes) !== substr($subBin, 0, $fullBytes)) {
            return false;
        }
        if ($remBits > 0) {
            $mask = (0xFF << (8 - $remBits)) & 0xFF;
            if ((ord($ipBin[$fullBytes]) & $mask) !== (ord($subBin[$fullBytes]) & $mask)) {
                return false;
            }
        }

        return true;
    }

    public static function isTrustedProxy(string $ip, array $trustedProxies): bool
    {
        foreach ($trustedProxies as $proxy) {
            if (is_string($proxy) && trim($proxy) !== '' && self::matchesCidr($ip, $proxy)) {
                return true;
            }
        }
        return false;
    }

    public static function resolveClientIp(array $trustedProxies = [], ?array $server = null): string
    {
        $srv = $server ?? $_SERVER;
        $remote = self::normalize((string) ($srv['REMOTE_ADDR'] ?? '')) ?? '127.0.0.1';

        if (empty($trustedProxies) || !self::isTrustedProxy($remote, $trustedProxies)) {
            return $remote;
        }

        $xff = (string) ($srv['HTTP_X_FORWARDED_FOR'] ?? '');
        if (trim($xff) === '') {
            return $remote;
        }

        $parts = array_reverse(array_map('trim', explode(',', $xff)));
        foreach ($parts as $candidate) {
            $norm = self::normalize($candidate);
            if ($norm === null) {
                return $remote;
            }
            if (!self::isTrustedProxy($norm, $trustedProxies)) {
                return $norm;
            }
        }

        return $remote;
    }
}
