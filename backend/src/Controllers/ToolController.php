<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Core\Database;
use App\Core\Request;
use App\Core\Response;
use App\Core\UrlSecurity;
use App\Services\CatalogService;
use PDO;

final class ToolController
{
    public static function index(Request $request): void
    {
        $result = CatalogService::listTable(
            'network_tools',
            ['name', 'category', 'platform', 'summary'],
            [
                'search' => $request->query('search'),
                'category' => $request->query('category'),
            ],
            $request->pagination()
        );
        Response::ok('Network tools retrieved.', $result);
    }

    public static function show(Request $request): void
    {
        $idOrSlug = (string) $request->param('id');
        $col = ctype_digit($idOrSlug) ? 'id' : 'slug';
        $pdo = Database::connection();
        $stmt = $pdo->prepare("SELECT * FROM network_tools WHERE {$col} = :val AND is_published = 1 LIMIT 1");
        $stmt->execute(['val' => $idOrSlug]);
        $item = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$item) {
            Response::error('Network tool not found.', 404);
        }
        Response::ok('Network tool retrieved.', ['tool' => $item]);
    }

    /**
     * Real DNS lookup via PHP dns_get_record() with strict hostname validation.
     */
    public static function dnsLookup(Request $request): void
    {
        $domain = strtolower($request->inputString('domain', ''));
        $domain = preg_replace('#^https?://#', '', $domain);
        $domain = rtrim(explode('/', $domain)[0], '.');

        if ($domain === '' || strlen($domain) > 253 || !preg_match('/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/', $domain)) {
            Response::error('Please enter a valid public domain name (e.g. example.com).', 422);
        }

        $typeMap = [
            'A' => DNS_A,
            'AAAA' => DNS_AAAA,
            'MX' => DNS_MX,
            'NS' => DNS_NS,
            'TXT' => DNS_TXT,
            'CNAME' => DNS_CNAME,
        ];
        $reqType = strtoupper($request->inputString('type', 'ALL'));
        $mask = $typeMap[$reqType] ?? (DNS_A | DNS_AAAA | DNS_MX | DNS_NS | DNS_TXT);

        $started = microtime(true);
        $records = @dns_get_record($domain, $mask);
        $elapsedMs = (int) round((microtime(true) - $started) * 1000);

        if ($records === false) {
            Response::error('DNS lookup failed or timed out for the requested domain.', 502);
        }

        Response::ok('DNS records retrieved.', [
            'domain' => $domain,
            'query_type' => isset($typeMap[$reqType]) ? $reqType : 'ALL',
            'elapsed_ms' => $elapsedMs,
            'records' => $records,
        ]);
    }

    /**
     * Real SSRF-safe & DNS-pinned HTTP/HTTPS response header inspector.
     */
    public static function httpHeaders(Request $request): void
    {
        $rawUrl = trim((string) $request->input('url', ''));
        $validated = UrlSecurity::validateExternalUrl($rawUrl);
        if (empty($validated['ok'])) {
            Response::error((string) $validated['error'], (int) $validated['status']);
        }

        $host = trim((string) $validated['host'], '[]');
        $port = (int) $validated['port'];
        $resolvedIp = (string) $validated['resolved_ip'];

        $ch = curl_init((string) $validated['url']);
        if ($ch === false) {
            Response::error('Failed to initialize HTTP client.', 500);
        }

        curl_setopt_array($ch, [
            CURLOPT_NOBODY => true,
            CURLOPT_HEADER => true,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_FOLLOWLOCATION => false,
            CURLOPT_MAXREDIRS => 0,
            CURLOPT_TIMEOUT => 8,
            CURLOPT_CONNECTTIMEOUT => 5,
            CURLOPT_PROTOCOLS => CURLPROTO_HTTP | CURLPROTO_HTTPS,
            CURLOPT_REDIR_PROTOCOLS => CURLPROTO_HTTP | CURLPROTO_HTTPS,
            CURLOPT_RESOLVE => ["{$host}:{$port}:{$resolvedIp}"],
            CURLOPT_USERAGENT => 'Netprotocol-Explorer-Inspector/1.0',
        ]);

        $started = microtime(true);
        $rawHeaders = curl_exec($ch);
        $elapsedMs = (int) round((microtime(true) - $started) * 1000);
        $httpCode = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $curlErr = curl_error($ch);
        curl_close($ch);

        if ($rawHeaders === false || $httpCode === 0) {
            Response::error('Unable to reach target URL' . ($curlErr !== '' ? ": {$curlErr}" : '.'), 502);
        }

        $parsedHeaders = [];
        foreach (preg_split('/\r\n|\n|\r/', trim((string) $rawHeaders)) as $line) {
            if (str_contains($line, ':')) {
                [$k, $v] = explode(':', $line, 2);
                $lower = strtolower(trim($k));
                if (!in_array($lower, ['set-cookie', 'server', 'x-powered-by'], true)) {
                    $parsedHeaders[trim($k)] = trim($v);
                }
            }
        }

        Response::ok('HTTP headers inspected.', [
            'url' => (string) $validated['url'],
            'status_code' => $httpCode,
            'elapsed_ms' => $elapsedMs,
            'resolved_ip' => $resolvedIp,
            'headers' => $parsedHeaders,
        ]);
    }

    /**
     * Real IPv4/IPv6 validator, classification, and reverse DNS lookup.
     */
    public static function ipInfo(Request $request): void
    {
        $ip = trim((string) $request->input('ip', ''));
        if ($ip === '') {
            $ip = $request->ip();
        }
        if (!filter_var($ip, FILTER_VALIDATE_IP)) {
            Response::error('Please enter a valid IPv4 or IPv6 address.', 422);
        }

        $isV6 = filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_IPV6) !== false;
        $isPublic = UrlSecurity::isPublicRoutableIp($ip);
        $ptr = $isPublic ? @gethostbyaddr($ip) : null;

        Response::ok('IP address analyzed.', [
            'ip' => $ip,
            'version' => $isV6 ? 'IPv6' : 'IPv4',
            'scope' => $isPublic ? 'Public / Globally Routable' : 'Private / Loopback / Reserved',
            'is_public' => $isPublic,
            'reverse_dns' => ($ptr && $ptr !== $ip) ? $ptr : null,
            'geolocation_note' => 'Offline MaxMind/GeoIP database is not configured on this server; only verified network classification and PTR records are shown.',
        ]);
    }
}
