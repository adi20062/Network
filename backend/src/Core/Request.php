<?php

declare(strict_types=1);

namespace App\Core;

/**
 * HTTP request wrapper with body-size caps, strict JSON parsing, and pagination helpers.
 */
final class Request
{
    private const MAX_BODY_BYTES = 1048576; // 1 MB
    private static array $trustedProxies = [];
    private array $jsonBody;
    private array $params = [];

    public static function setTrustedProxies(array $proxies): void
    {
        self::$trustedProxies = $proxies;
    }

    public function __construct()
    {
        $contentLen = (int) ($_SERVER['CONTENT_LENGTH'] ?? 0);
        if ($contentLen > self::MAX_BODY_BYTES) {
            Response::error('Request payload exceeds maximum 1 MB limit.', 413);
        }

        $raw = file_get_contents('php://input', false, null, 0, self::MAX_BODY_BYTES + 1);
        if ($raw !== false && strlen($raw) > self::MAX_BODY_BYTES) {
            Response::error('Request payload exceeds maximum 1 MB limit.', 413);
        }

        if ($raw !== false && trim($raw) !== '') {
            $decoded = json_decode($raw, true);
            $contentType = strtolower((string) ($_SERVER['CONTENT_TYPE'] ?? ''));
            if (json_last_error() !== JSON_ERROR_NONE && str_contains($contentType, 'application/json')) {
                Response::error('Malformed JSON request body.', 400, null, 'INVALID_JSON');
            }
            if (str_contains($contentType, 'application/json') && !is_array($decoded)) {
                Response::error('JSON request body must be an object or array.', 400, null, 'INVALID_JSON');
            }
            $this->jsonBody = is_array($decoded) ? $decoded : [];
        } else {
            $this->jsonBody = [];
        }
    }

    public function method(): string
    {
        return strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
    }

    public function path(): string
    {
        $rawUri = (string) ($_SERVER['REQUEST_URI'] ?? '/');
        if (str_contains($rawUri, "\0") || str_contains(strtolower($rawUri), '%00')) {
            Response::error('Malformed request URI.', 400, null, 'BAD_REQUEST');
        }
        $uriPath = parse_url($rawUri, PHP_URL_PATH) ?: '/';
        $scriptDir = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '')), '/');

        if ($scriptDir !== '' && $scriptDir !== '/' && str_starts_with($uriPath, $scriptDir)) {
            $uriPath = substr($uriPath, strlen($scriptDir));
        } elseif (preg_match('#^.*?/api(/.*)$#', $uriPath, $matches)) {
            $uriPath = $matches[1];
        }

        $uriPath = '/' . ltrim($uriPath, '/');
        if ($uriPath !== '/' && str_ends_with($uriPath, '/')) {
            $uriPath = rtrim($uriPath, '/');
        }
        return $uriPath;
    }

    public function body(): array
    {
        return !empty($this->jsonBody) ? $this->jsonBody : $_POST;
    }

    public function input(string $key, mixed $default = null): mixed
    {
        $data = $this->body();
        return $data[$key] ?? $default;
    }

    public function query(?string $key = null, mixed $default = null): mixed
    {
        if ($key === null) {
            return $_GET;
        }
        return $_GET[$key] ?? $default;
    }

    public function queryString(string $key, string $default = ''): string
    {
        return self::safeString($_GET[$key] ?? null, $default);
    }

    public function inputString(string $key, string $default = ''): string
    {
        $data = $this->body();
        return self::safeString($data[$key] ?? null, $default);
    }

    public static function safeString(mixed $value, string $default = ''): string
    {
        if (is_string($value)) {
            return trim($value);
        }
        if (is_int($value) || is_float($value) || is_bool($value)) {
            return trim((string) $value);
        }
        return $default;
    }

    public function setParams(array $params): void
    {
        $this->params = $params;
    }

    public function param(string $key, mixed $default = null): mixed
    {
        return $this->params[$key] ?? $default;
    }

    public function pagination(int $defaultLimit = 12, int $maxLimit = 100): array
    {
        $rawPage = $this->query('page', 1);
        $rawLimit = $this->query('limit', $defaultLimit);
        $page = is_scalar($rawPage) ? max(1, (int) $rawPage) : 1;
        $limit = is_scalar($rawLimit) ? (int) $rawLimit : $defaultLimit;
        $limit = max(1, min($maxLimit, $limit));
        $offset = ($page - 1) * $limit;

        return [
            'page' => $page,
            'limit' => $limit,
            'offset' => $offset,
        ];
    }

    public function ip(): string
    {
        return IpUtils::resolveClientIp(self::$trustedProxies);
    }

    public function userAgent(): string
    {
        return substr((string) ($_SERVER['HTTP_USER_AGENT'] ?? 'Unknown'), 0, 300);
    }

    public static function isHttps(): bool
    {
        if (!empty($_SERVER['HTTPS']) && strtolower((string) $_SERVER['HTTPS']) !== 'off') {
            return true;
        }
        if ((int) ($_SERVER['SERVER_PORT'] ?? 0) === 443) {
            return true;
        }
        $remoteIp = (string) ($_SERVER['REMOTE_ADDR'] ?? '');
        if ($remoteIp !== '' && !empty(self::$trustedProxies) && IpUtils::isTrustedProxy($remoteIp, self::$trustedProxies)) {
            $proto = strtolower((string) ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? ''));
            return $proto === 'https';
        }
        return false;
    }
}
