<?php

declare(strict_types=1);

namespace App\Core;

/**
 * Centralized SSRF & URL security validator with DNS A/AAAA checks,
 * CGNAT/IPv6-mapped IPv4 blocking, port allowlisting, and IP pinning for cURL.
 */
final class UrlSecurity
{
    public const DEFAULT_ALLOWED_PORTS = [80, 443, 8080, 8443];

    public static function isPublicRoutableIp(string $ip): bool
    {
        $clean = trim($ip, "[] \t\n\r\0\x0B");
        if ($clean === '') {
            return false;
        }

        // Unwrap IPv4-mapped IPv6 addresses (e.g. ::ffff:127.0.0.1 or ::ffff:7f00:1)
        if (filter_var($clean, FILTER_VALIDATE_IP, FILTER_FLAG_IPV6) !== false) {
            $packed = @inet_pton($clean);
            if ($packed === false || strlen($packed) !== 16) {
                return false;
            }
            // Check ::ffff:0:0/96 IPv4-mapped prefix
            if (substr($packed, 0, 12) === str_repeat("\x00", 10) . "\xff\xff") {
                $mappedV4 = @inet_ntop(substr($packed, 12, 4));
                return is_string($mappedV4) && self::isPublicRoutableIp($mappedV4);
            }
        }

        if (filter_var($clean, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE) === false) {
            return false;
        }

        if (filter_var($clean, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4) !== false) {
            $long = ip2long($clean);
            if ($long === false) {
                return false;
            }
            // Block RFC 6598 CGNAT (100.64.0.0/10), 0.0.0.0/8, and Multicast/Reserved (224.0.0.0/4+)
            if (($long & 0xFFC00000) === 0x64400000) {
                return false;
            }
            if (($long & 0xFF000000) === 0x00000000) {
                return false;
            }
            if (($long & 0xF0000000) === 0xE0000000) {
                return false;
            }
        }

        return true;
    }

    /**
     * Validates an external HTTP(S) URL, blocks credentials/internal names/ports/non-public IPs,
     * and returns pinned IP metadata suitable for CURLOPT_RESOLVE.
     */
    public static function validateExternalUrl(string $rawUrl, array $allowedPorts = self::DEFAULT_ALLOWED_PORTS): array
    {
        $url = trim($rawUrl);
        if ($url === '' || strlen($url) > 500) {
            return ['ok' => false, 'status' => 422, 'error' => 'Valid URL (1-500 characters) is required.'];
        }

        $parsed = parse_url($url);
        if (!$parsed || empty($parsed['scheme']) || empty($parsed['host'])) {
            return ['ok' => false, 'status' => 422, 'error' => 'Invalid URL format.'];
        }

        if (isset($parsed['user']) || isset($parsed['pass'])) {
            return ['ok' => false, 'status' => 403, 'error' => 'Embedded URL credentials are not permitted.'];
        }

        $scheme = strtolower((string) $parsed['scheme']);
        if (!in_array($scheme, ['http', 'https'], true)) {
            return ['ok' => false, 'status' => 422, 'error' => 'Only http and https URL schemes are allowed.'];
        }

        $hostRaw = strtolower(trim((string) $parsed['host']));
        $host = trim(rtrim($hostRaw, '.'), '[]');
        if ($host === '') {
            return ['ok' => false, 'status' => 422, 'error' => 'Invalid target host.'];
        }

        $port = isset($parsed['port']) ? (int) $parsed['port'] : ($scheme === 'https' ? 443 : 80);
        if (!in_array($port, $allowedPorts, true)) {
            return [
                'ok' => false,
                'status' => 403,
                'error' => 'Restricted destination port. Allowed ports: ' . implode(', ', $allowedPorts) . '.',
            ];
        }

        $blockedNames = ['localhost', 'localhost.localdomain', 'ip6-localhost', 'ip6-loopback', 'metadata.google.internal'];
        if (
            in_array($host, $blockedNames, true) ||
            str_ends_with($host, '.local') ||
            str_ends_with($host, '.internal') ||
            str_ends_with($host, '.localhost')
        ) {
            return [
                'ok' => false,
                'status' => 403,
                'error' => 'Destination blocked by SSRF policy (private, loopback, link-local, or internal host).',
            ];
        }

        if (filter_var($host, FILTER_VALIDATE_IP)) {
            if (!self::isPublicRoutableIp($host)) {
                return [
                    'ok' => false,
                    'status' => 403,
                    'error' => 'Destination blocked by SSRF policy (private, loopback, CGNAT, or reserved IP).',
                ];
            }
            return [
                'ok' => true,
                'url' => $url,
                'scheme' => $scheme,
                'host' => $hostRaw,
                'port' => $port,
                'resolved_ip' => $host,
            ];
        }

        $ips = [];
        $records = @dns_get_record($host, DNS_A | DNS_AAAA);
        if (is_array($records)) {
            foreach ($records as $rec) {
                if (!empty($rec['ip'])) {
                    $ips[] = (string) $rec['ip'];
                } elseif (!empty($rec['ipv6'])) {
                    $ips[] = (string) $rec['ipv6'];
                }
            }
        }
        if (empty($ips)) {
            $v4 = @gethostbynamel($host);
            if (is_array($v4)) {
                $ips = $v4;
            }
        }
        if (empty($ips)) {
            return [
                'ok' => false,
                'status' => 422,
                'error' => 'Could not resolve target hostname.',
            ];
        }

        foreach ($ips as $ip) {
            if (!self::isPublicRoutableIp($ip)) {
                return [
                    'ok' => false,
                    'status' => 403,
                    'error' => 'Blocked: private, loopback, CGNAT, or reserved IP destinations are not allowed.',
                ];
            }
        }

        return [
            'ok' => true,
            'url' => $url,
            'scheme' => $scheme,
            'host' => $hostRaw,
            'port' => $port,
            'resolved_ip' => $ips[0],
        ];
    }
}
