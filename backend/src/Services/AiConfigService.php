<?php

declare(strict_types=1);

namespace App\Services;

use App\Core\Database;
use PDO;

/**
 * Resolves server-side NETPRO AI configuration from environment variables and MySQL overrides.
 * Never returns raw API keys to frontend or unprivileged endpoints.
 */
final class AiConfigService
{
    public static function getRuntimeConfig(array $appConfig): array
    {
        $pdo = Database::connection();
        $rows = [];
        try {
            $stmt = $pdo->query('SELECT setting_key, setting_value FROM ai_settings');
            foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) ?: [] as $row) {
                $rows[$row['setting_key']] = (string) ($row['setting_value'] ?? '');
            }
        } catch (\Throwable) {
            $rows = [];
        }

        $envAi = $appConfig['ai'] ?? [];
        $provider = trim($rows['ai_provider'] ?? '') !== ''
            ? strtolower(trim((string) $rows['ai_provider']))
            : strtolower(trim((string) ($envAi['provider'] ?? 'gemini')));
        if ($provider === '') {
            $provider = 'gemini';
        }

        $defaultModel = match ($provider) {
            'openai_compatible', 'openai' => 'gpt-4o-mini',
            'ollama' => 'llama3.1',
            default => 'gemini-2.5-flash',
        };

        $model = trim($rows['ai_model'] ?? '') !== ''
            ? trim((string) $rows['ai_model'])
            : (trim((string) ($envAi['model'] ?? '')) !== '' ? trim((string) $envAi['model']) : $defaultModel);

        $baseUrl = trim($rows['ai_api_base_url'] ?? '') !== ''
            ? trim((string) $rows['ai_api_base_url'])
            : trim((string) ($envAi['base_url'] ?? ''));

        $apiKey = '';
        $encKey = trim((string) ($rows['ai_api_key_enc'] ?? ''));
        if ($encKey !== '' && !empty($appConfig['app']['key'])) {
            $apiKey = CryptoService::decryptSecret($encKey, (string) $appConfig['app']['key']);
        }
        if ($apiKey === '') {
            $apiKey = trim((string) ($envAi['api_key'] ?? ''));
        }

        $enabled = ($rows['ai_enabled'] ?? '1') === '1';
        $requiresKey = $provider !== 'ollama';
        $configured = $enabled && (!$requiresKey || $apiKey !== '') && ($provider !== 'ollama' || $baseUrl !== '');

        return [
            'enabled' => $enabled,
            'configured' => $configured,
            'provider' => $provider,
            'model' => $model,
            'base_url' => $baseUrl,
            'api_key' => $apiKey,
            'has_api_key' => $apiKey !== '',
            'key_hint' => self::maskKey($apiKey),
            'streaming_enabled' => ($rows['ai_streaming_enabled'] ?? '1') === '1',
            'guest_enabled' => ($rows['ai_guest_enabled'] ?? '1') === '1',
            'limits' => [
                'guest' => max(1, (int) ($rows['ai_guest_daily_limit'] ?? 8)),
                'student' => max(1, (int) ($rows['ai_student_daily_limit'] ?? 40)),
                'premium' => max(1, (int) ($rows['ai_premium_daily_limit'] ?? 200)),
                'admin' => max(1, (int) ($rows['ai_admin_daily_limit'] ?? 500)),
            ],
            'max_input_chars' => max(200, min(16000, (int) ($rows['ai_max_input_chars'] ?? 4000))),
            'max_context_messages' => max(2, min(30, (int) ($rows['ai_max_context_messages'] ?? 10))),
            'retention_days' => max(7, min(3650, (int) ($rows['ai_retention_days'] ?? 90))),
            'timeout_seconds' => max(5, min(120, (int) ($rows['ai_timeout_seconds'] ?? ($envAi['timeout_seconds'] ?? 30)))),
            'price_input_per_1k' => is_numeric($rows['ai_price_per_1k_input_usd'] ?? null)
                ? (float) $rows['ai_price_per_1k_input_usd']
                : null,
            'price_output_per_1k' => is_numeric($rows['ai_price_per_1k_output_usd'] ?? null)
                ? (float) $rows['ai_price_per_1k_output_usd']
                : null,
        ];
    }

    public static function getPublicStatus(array $appConfig): array
    {
        $cfg = self::getRuntimeConfig($appConfig);
        $status = !$cfg['enabled']
            ? 'disabled'
            : ($cfg['configured'] ? 'ready' : 'unconfigured');

        return [
            'name' => 'NETPRO AI',
            'subtitle' => 'Your Intelligent Networking & Programming Assistant',
            'enabled' => $cfg['enabled'],
            'configured' => $cfg['configured'],
            'online' => $cfg['configured'],
            'status' => $status,
            'provider' => $cfg['provider'],
            'model' => $cfg['model'],
            'guest_enabled' => $cfg['guest_enabled'],
            'streaming_supported' => $cfg['streaming_enabled'],
            'max_input_chars' => $cfg['max_input_chars'],
            'languages' => ['English', 'Hindi', 'Hinglish'],
        ];
    }

    public static function getDailyLimitForUser(?array $user, array $cfg): int
    {
        if ($user === null) {
            return $cfg['guest_enabled'] ? $cfg['limits']['guest'] : 0;
        }
        $roles = $user['roles'] ?? [];
        if (in_array('super_admin', $roles, true) || in_array('admin', $roles, true)) {
            return $cfg['limits']['admin'];
        }
        if (
            in_array('premium_student', $roles, true) ||
            in_array('content_editor', $roles, true) ||
            in_array('moderator', $roles, true) ||
            in_array('support_agent', $roles, true)
        ) {
            return $cfg['limits']['premium'];
        }
        return $cfg['limits']['student'];
    }

    private static function maskKey(string $key): ?string
    {
        $len = strlen($key);
        if ($len === 0) {
            return null;
        }
        if ($len <= 8) {
            return str_repeat('*', $len);
        }
        return substr($key, 0, 4) . '...' . substr($key, -4);
    }
}
