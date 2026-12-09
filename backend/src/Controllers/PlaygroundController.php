<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Core\AuthContext;
use App\Core\Database;
use App\Core\Request;
use App\Core\Response;
use App\Core\UrlSecurity;
use App\Services\ActivityLogger;
use PDO;

/**
 * SSRF-hardened API Playground proxy and persistent request history.
 */
final class PlaygroundController
{
    private const MAX_RESPONSE_BYTES = 524288; // 512 KB
    private const TIMEOUT_SECONDS = 8;

    public static function execute(Request $request): void
    {
        $userId = (int) AuthContext::id();
        $data = $request->body();

        $method = strtoupper(Request::safeString($data['method'] ?? null, 'GET') ?: 'GET');
        $allowedMethods = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'];
        if (!in_array($method, $allowedMethods, true)) {
            Response::error('Unsupported HTTP method.', 422);
        }

        $rawUrl = Request::safeString($data['url'] ?? null, '');
        $validated = UrlSecurity::validateExternalUrl($rawUrl);
        if (empty($validated['ok'])) {
            if ((int) $validated['status'] === 403) {
                ActivityLogger::log($userId, 'playground.ssrf_blocked', 'playground', null, "Blocked SSRF target: {$rawUrl}", $request);
            }
            Response::error((string) $validated['error'], (int) $validated['status']);
        }

        $host = trim((string) $validated['host'], '[]');
        $port = (int) $validated['port'];
        $resolvedIp = (string) $validated['resolved_ip'];

        // Apply query params safely
        $queryParams = is_array($data['query_params'] ?? null) ? $data['query_params'] : [];
        $finalUrl = self::appendQueryParams($rawUrl, $queryParams);

        $customHeaders = is_array($data['headers'] ?? null) ? $data['headers'] : [];
        $curlHeaders = ['User-Agent: Netprotocol-Explorer-Playground/1.0'];
        $blockedRequestHeaders = ['host', 'cookie', 'authorization', 'x-forwarded-for', 'x-real-ip'];
        foreach ($customHeaders as $k => $v) {
            if (!is_scalar($k) || !is_scalar($v)) {
                continue;
            }
            $hk = trim((string) $k);
            if ($hk === '' || in_array(strtolower($hk), $blockedRequestHeaders, true)) {
                continue;
            }
            $hv = str_replace(["\r", "\n"], '', trim((string) $v));
            $curlHeaders[] = "{$hk}: {$hv}";
        }

        $body = isset($data['body']) && is_scalar($data['body']) && (string) $data['body'] !== '' ? (string) $data['body'] : null;

        $ch = curl_init();
        $responseHeaders = [];
        $responseBody = '';
        $truncated = false;

        curl_setopt_array($ch, [
            CURLOPT_URL => $finalUrl,
            CURLOPT_CUSTOMREQUEST => $method,
            CURLOPT_RETURNTRANSFER => false,
            CURLOPT_FOLLOWLOCATION => false, // Prevent 302 redirect SSRF bypasses
            CURLOPT_MAXREDIRS => 0,
            CURLOPT_CONNECTTIMEOUT => 5,
            CURLOPT_TIMEOUT => self::TIMEOUT_SECONDS,
            CURLOPT_HTTPHEADER => $curlHeaders,
            CURLOPT_PROTOCOLS => CURLPROTO_HTTP | CURLPROTO_HTTPS,
            CURLOPT_RESOLVE => ["{$host}:{$port}:{$resolvedIp}"], // Pin DNS resolution against DNS rebinding
            CURLOPT_HEADERFUNCTION => static function ($curl, string $headerLine) use (&$responseHeaders): int {
                $len = strlen($headerLine);
                $parts = explode(':', $headerLine, 2);
                if (count($parts) === 2) {
                    $name = strtolower(trim($parts[0]));
                    if (!in_array($name, ['set-cookie', 'server', 'x-powered-by'], true)) {
                        $responseHeaders[trim($parts[0])] = trim($parts[1]);
                    }
                }
                return $len;
            },
            CURLOPT_WRITEFUNCTION => static function ($curl, string $chunk) use (&$responseBody, &$truncated): int {
                $remaining = self::MAX_RESPONSE_BYTES - strlen($responseBody);
                if ($remaining <= 0) {
                    $truncated = true;
                    return 0;
                }
                if (strlen($chunk) > $remaining) {
                    $responseBody .= substr($chunk, 0, $remaining);
                    $truncated = true;
                    return 0;
                }
                $responseBody .= $chunk;
                return strlen($chunk);
            },
        ]);

        if ($body !== null && in_array($method, ['POST', 'PUT', 'PATCH', 'DELETE'], true)) {
            curl_setopt($ch, CURLOPT_POSTFIELDS, $body);
        }

        $startNs = hrtime(true);
        $ok = curl_exec($ch);
        $elapsedMs = (int) round((hrtime(true) - $startNs) / 1_000_000);
        $statusCode = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $curlErr = curl_error($ch);
        curl_close($ch);

        if ($ok === false && $responseBody === '' && !$truncated) {
            Response::error('Upstream request failed or timed out: ' . ($curlErr ?: 'Connection blocked'), 502);
        }

        $historyId = self::saveHistory(
            $userId,
            $method,
            $finalUrl,
            $customHeaders,
            $queryParams,
            $body,
            $statusCode,
            $elapsedMs,
            $responseHeaders,
            substr($responseBody, 0, 16000)
        );

        Response::ok('Request executed safely.', [
            'history_id' => $historyId,
            'status_code' => $statusCode,
            'response_time_ms' => $elapsedMs,
            'headers' => $responseHeaders,
            'body' => $responseBody,
            'truncated' => $truncated,
            'mode' => 'live_ssrf_protected',
        ]);
    }

    /**
     * Explicit Educational Mock Sandbox endpoint (no outbound network calls).
     */
    public static function demoEcho(Request $request): void
    {
        $userId = (int) AuthContext::id();
        $data = $request->body();
        $method = strtoupper(trim((string) ($data['method'] ?? 'GET')));
        $url = trim((string) ($data['url'] ?? 'https://mock.netprotocol.edu/v1/echo'));

        $simulatedBody = json_encode([
            'educational_simulation' => true,
            'note' => 'Simulated response generated inside isolated PHP sandbox (no outbound network request sent).',
            'received_method' => $method,
            'target_url' => $url,
            'query_params' => $data['query_params'] ?? [],
            'headers' => $data['headers'] ?? [],
            'body' => $data['body'] ?? null,
            'server_timestamp' => gmdate('c'),
        ], JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES);

        $headers = ['Content-Type' => 'application/json', 'X-Playground-Mode' => 'Educational-Mock-Sandbox'];
        $historyId = self::saveHistory(
            $userId,
            $method,
            $url,
            is_array($data['headers'] ?? null) ? $data['headers'] : [],
            is_array($data['query_params'] ?? null) ? $data['query_params'] : [],
            $data['body'] ?? null,
            200,
            4,
            $headers,
            $simulatedBody
        );

        Response::ok('Educational mock request simulated.', [
            'history_id' => $historyId,
            'status_code' => 200,
            'response_time_ms' => 4,
            'headers' => $headers,
            'body' => $simulatedBody,
            'truncated' => false,
            'mode' => 'educational_mock',
        ]);
    }

    public static function history(Request $request): void
    {
        $userId = (int) AuthContext::id();
        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'SELECT id, method, url, request_headers_json, request_query_json, request_body,
                    status_code, response_time_ms, response_headers_json, response_preview, created_at
             FROM api_playground_history WHERE user_id = :uid ORDER BY created_at DESC LIMIT 30'
        );
        $stmt->execute(['uid' => $userId]);
        $items = $stmt->fetchAll(PDO::FETCH_ASSOC) ?: [];
        foreach ($items as &$item) {
            $item['id'] = (int) $item['id'];
            $item['status_code'] = (int) $item['status_code'];
            $item['response_time_ms'] = (int) $item['response_time_ms'];
            $item['request_headers'] = json_decode((string) ($item['request_headers_json'] ?? '{}'), true) ?: [];
            $item['request_query'] = json_decode((string) ($item['request_query_json'] ?? '{}'), true) ?: [];
            $item['response_headers'] = json_decode((string) ($item['response_headers_json'] ?? '{}'), true) ?: [];
        }

        Response::ok('Playground history retrieved.', ['items' => $items]);
    }

    public static function deleteHistory(Request $request): void
    {
        $userId = (int) AuthContext::id();
        $id = (int) $request->param('id');
        $pdo = Database::connection();
        $stmt = $pdo->prepare('DELETE FROM api_playground_history WHERE id = :id AND user_id = :uid');
        $stmt->execute(['id' => $id, 'uid' => $userId]);
        if ($stmt->rowCount() === 0) {
            Response::error('History entry not found.', 404);
        }
        Response::ok('History entry deleted.');
    }

    private static function appendQueryParams(string $url, array $params): string
    {
        $clean = [];
        foreach ($params as $k => $v) {
            $key = trim((string) $k);
            if ($key !== '') {
                $clean[$key] = (string) $v;
            }
        }
        if (empty($clean)) {
            return $url;
        }
        $sep = str_contains($url, '?') ? '&' : '?';
        return $url . $sep . http_build_query($clean);
    }

    private static function saveHistory(
        int $userId,
        string $method,
        string $url,
        array $reqHeaders,
        array $reqQuery,
        ?string $reqBody,
        int $statusCode,
        int $elapsedMs,
        array $respHeaders,
        string $respPreview
    ): int {
        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'INSERT INTO api_playground_history
                (user_id, method, url, request_headers_json, request_query_json, request_body, status_code, response_time_ms, response_headers_json, response_preview)
             VALUES (:uid, :method, :url, :rh, :rq, :rb, :sc, :rt, :rsh, :rp)'
        );
        $stmt->execute([
            'uid' => $userId,
            'method' => $method,
            'url' => substr($url, 0, 500),
            'rh' => json_encode($reqHeaders),
            'rq' => json_encode($reqQuery),
            'rb' => $reqBody,
            'sc' => $statusCode,
            'rt' => $elapsedMs,
            'rsh' => json_encode($respHeaders),
            'rp' => $respPreview,
        ]);
        return (int) $pdo->lastInsertId();
    }
}
