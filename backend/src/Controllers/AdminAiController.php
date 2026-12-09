<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Core\AuthContext;
use App\Core\Database;
use App\Core\Request;
use App\Core\Response;
use App\Core\UrlSecurity;
use App\Services\AiConfigService;
use App\Services\AuditService;
use App\Services\CryptoService;
use PDO;

/**
 * RBAC-protected Admin endpoints for NETPRO AI configuration, usage analytics, logs, and RAG knowledge base.
 */
final class AdminAiController
{
    private static array $config = [];

    public static function setConfig(array $config): void
    {
        self::$config = $config;
    }

    public static function getSettings(Request $request): void
    {
        $cfg = AiConfigService::getRuntimeConfig(self::$config);
        // Never return decrypted plaintext api_key!
        unset($cfg['api_key']);
        Response::ok('AI administration settings retrieved.', [
            'settings' => $cfg,
            'health' => AiConfigService::getPublicStatus(self::$config),
        ]);
    }

    public static function updateSettings(Request $request): void
    {
        $data = $request->body();
        $actorId = AuthContext::id();
        $pdo = Database::connection();

        $allowedMap = [
            'enabled' => 'ai_enabled',
            'provider' => 'ai_provider',
            'model' => 'ai_model',
            'base_url' => 'ai_api_base_url',
            'streaming_enabled' => 'ai_streaming_enabled',
            'guest_enabled' => 'ai_guest_enabled',
            'guest_daily_limit' => 'ai_guest_daily_limit',
            'student_daily_limit' => 'ai_student_daily_limit',
            'premium_daily_limit' => 'ai_premium_daily_limit',
            'admin_daily_limit' => 'ai_admin_daily_limit',
            'max_input_chars' => 'ai_max_input_chars',
            'max_context_messages' => 'ai_max_context_messages',
            'retention_days' => 'ai_retention_days',
            'timeout_seconds' => 'ai_timeout_seconds',
            'price_input_per_1k' => 'ai_price_per_1k_input_usd',
            'price_output_per_1k' => 'ai_price_per_1k_output_usd',
        ];

        $stmt = $pdo->prepare('UPDATE ai_settings SET setting_value = :val, updated_by = :uid WHERE setting_key = :key');
        foreach ($allowedMap as $inputKey => $dbKey) {
            if (!array_key_exists($inputKey, $data)) {
                continue;
            }
            $val = $data[$inputKey];
            if (is_bool($val)) {
                $strVal = $val ? '1' : '0';
            } elseif (is_scalar($val)) {
                $strVal = trim((string) $val);
            } else {
                Response::error("Invalid scalar value for {$inputKey}.", 422);
            }
            if ($inputKey === 'provider' && $strVal !== '' && !in_array(strtolower($strVal), ['gemini', 'openai_compatible', 'openai', 'ollama'], true)) {
                Response::error('Invalid AI provider specified.', 422);
            }
            if ($inputKey === 'base_url' && $strVal !== '') {
                $targetProvider = strtolower(Request::safeString($data['provider'] ?? null, 'gemini') ?: 'gemini');
                $parsedBase = parse_url($strVal);
                $scheme = strtolower((string) ($parsedBase['scheme'] ?? ''));
                $host = strtolower(trim((string) ($parsedBase['host'] ?? ''), '[]'));
                if (!$parsedBase || $host === '' || isset($parsedBase['user']) || isset($parsedBase['pass'])) {
                    Response::error('Invalid AI provider base_url format.', 422);
                }
                if ($targetProvider === 'ollama') {
                    if (!in_array($scheme, ['http', 'https'], true)) {
                        Response::error('Ollama base_url must use http:// or https://.', 422);
                    }
                } else {
                    if ($scheme !== 'https') {
                        Response::error('Remote AI provider base_url must use HTTPS.', 422);
                    }
                    $urlCheck = UrlSecurity::validateExternalUrl($strVal);
                    if (empty($urlCheck['ok'])) {
                        Response::error((string) $urlCheck['error'], (int) $urlCheck['status']);
                    }
                }
            }
            $stmt->execute(['val' => $strVal, 'uid' => $actorId, 'key' => $dbKey]);
        }

        // Optional encrypted API key update (never logged in plaintext, blank preserves existing; pass clear_api_key=true to remove)
        if (!empty($data['clear_api_key'])) {
            $stmt->execute(['val' => '', 'uid' => $actorId, 'key' => 'ai_api_key_enc']);
        } elseif (!empty($data['api_key']) && is_string($data['api_key'])) {
            $appKey = (string) (self::$config['app']['key'] ?? '');
            if ($appKey === '') {
                Response::error('Server APP_KEY is required to encrypt API keys.', 500);
            }
            $enc = CryptoService::encryptSecret(trim($data['api_key']), $appKey);
            $stmt->execute(['val' => $enc, 'uid' => $actorId, 'key' => 'ai_api_key_enc']);
        }

        AuditService::recordAudit($actorId, null, 'admin.ai_settings_updated', 'Updated NETPRO AI governance configuration', 'success', $request);
        $updated = AiConfigService::getRuntimeConfig(self::$config);
        unset($updated['api_key']);
        Response::ok('AI settings saved safely.', ['settings' => $updated]);
    }

    public static function usage(Request $request): void
    {
        $pdo = Database::connection();

        $summary = $pdo->query(
            "SELECT
                COUNT(*) AS total_requests,
                SUM(request_status = 'success') AS success_requests,
                SUM(request_status != 'success') AS error_requests,
                COALESCE(SUM(input_usage), 0) AS total_input_tokens,
                COALESCE(SUM(output_usage), 0) AS total_output_tokens,
                COALESCE(SUM(estimated_cost_usd), 0) AS total_cost_usd,
                ROUND(AVG(CASE WHEN request_status = 'success' THEN latency_ms ELSE NULL END)) AS avg_latency_ms
             FROM ai_usage_logs"
        )->fetch(PDO::FETCH_ASSOC) ?: [];

        $byStatus = $pdo->query(
            'SELECT request_status AS label, COUNT(*) AS value FROM ai_usage_logs GROUP BY request_status ORDER BY value DESC'
        )->fetchAll(PDO::FETCH_ASSOC) ?: [];

        $topUsers = $pdo->query(
            "SELECT COALESCE(u.username, 'guest') AS username, COALESCE(u.email, l.ip_address) AS email,
                    COUNT(*) AS requests, COALESCE(SUM(l.input_usage + l.output_usage), 0) AS tokens
             FROM ai_usage_logs l
             LEFT JOIN users u ON u.id = l.user_id
             GROUP BY COALESCE(u.id, 0), COALESCE(u.username, 'guest'), COALESCE(u.email, l.ip_address)
             ORDER BY requests DESC
             LIMIT 15"
        )->fetchAll(PDO::FETCH_ASSOC) ?: [];

        $convCount = (int) $pdo->query('SELECT COUNT(*) FROM ai_conversations')->fetchColumn();
        $msgCount = (int) $pdo->query('SELECT COUNT(*) FROM ai_messages')->fetchColumn();

        Response::ok('AI usage analytics retrieved.', [
            'summary' => $summary,
            'by_status' => $byStatus,
            'top_users' => $topUsers,
            'counts' => [
                'conversations' => $convCount,
                'messages' => $msgCount,
            ],
        ]);
    }

    public static function logs(Request $request): void
    {
        $limit = max(1, min(100, (int) $request->query('limit', 40)));
        $statusFilter = trim((string) $request->query('status', ''));

        $pdo = Database::connection();
        $where = '1=1';
        $params = [];
        if ($statusFilter !== '') {
            $where .= ' AND l.request_status = :st';
            $params['st'] = $statusFilter;
        }

        $stmt = $pdo->prepare(
            "SELECT l.id, l.user_id, u.username, l.ip_address, l.provider, l.model,
                    l.input_usage, l.output_usage, l.estimated_cost_usd, l.request_status,
                    l.error_code, l.error_message, l.latency_ms, l.created_at
             FROM ai_usage_logs l
             LEFT JOIN users u ON u.id = l.user_id
             WHERE {$where}
             ORDER BY l.created_at DESC
             LIMIT :lim"
        );
        foreach ($params as $k => $v) {
            $stmt->bindValue($k, $v);
        }
        $stmt->bindValue('lim', $limit, PDO::PARAM_INT);
        $stmt->execute();

        Response::ok('AI request logs retrieved.', ['items' => $stmt->fetchAll(PDO::FETCH_ASSOC) ?: []]);
    }

    public static function listKnowledge(Request $request): void
    {
        $pdo = Database::connection();
        $items = $pdo->query(
            'SELECT id, slug, title, category, tags, source_reference, is_active, updated_at
             FROM ai_knowledge_documents
             ORDER BY updated_at DESC'
        )->fetchAll(PDO::FETCH_ASSOC) ?: [];
        Response::ok('Knowledge documents retrieved.', ['items' => $items]);
    }

    public static function createKnowledge(Request $request): void
    {
        $data = $request->body();
        $title = trim((string) ($data['title'] ?? ''));
        $category = trim((string) ($data['category'] ?? 'General'));
        $content = trim((string) ($data['content'] ?? ''));
        if ($title === '' || $content === '') {
            Response::error('title and content are required.', 422);
        }
        $slug = strtolower(preg_replace('/[^a-zA-Z0-9-]+/', '-', trim((string) ($data['slug'] ?? $title))) ?? 'doc');
        $slug = trim($slug, '-') . '-' . substr(bin2hex(random_bytes(3)), 0, 6);

        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'INSERT INTO ai_knowledge_documents (slug, title, category, tags, content, source_reference, is_active, created_by)
             VALUES (:slug, :title, :cat, :tags, :content, :ref, 1, :uid)'
        );
        $stmt->execute([
            'slug' => $slug,
            'title' => mb_substr($title, 0, 180),
            'cat' => mb_substr($category, 0, 80),
            'tags' => mb_substr((string) ($data['tags'] ?? ''), 0, 255),
            'content' => $content,
            'ref' => mb_substr((string) ($data['source_reference'] ?? 'Admin Custom Knowledge'), 0, 255),
            'uid' => AuthContext::id(),
        ]);

        AuditService::recordAudit(AuthContext::id(), (int) $pdo->lastInsertId(), 'admin.ai_knowledge_created', "Added KB doc {$title}", 'success', $request);
        Response::created('Knowledge document added.', ['id' => (int) $pdo->lastInsertId(), 'slug' => $slug]);
    }

    public static function deleteKnowledge(Request $request): void
    {
        $id = (int) $request->param('id');
        Database::connection()->prepare('DELETE FROM ai_knowledge_documents WHERE id = :id')->execute(['id' => $id]);
        AuditService::recordAudit(AuthContext::id(), $id, 'admin.ai_knowledge_deleted', "Deleted KB doc #{$id}", 'success', $request);
        Response::ok('Knowledge document deleted.');
    }
}
