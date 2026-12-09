<?php

declare(strict_types=1);

namespace App\Services;

/**
 * Modular server-side AI Provider HTTP Client (cURL).
 * Supports Google Gemini, OpenAI-compatible Chat Completions, and local Ollama servers.
 */
final class AiProviderClient
{
    /**
     * Send a non-streaming completion request to the configured provider.
     * Returns: ['ok' => bool, 'content' => string, 'input_tokens' => int, 'output_tokens' => int,
     *           'error_code' => ?string, 'error_message' => ?string, 'http_status' => int, 'latency_ms' => int]
     */
    public static function complete(array $cfg, string $systemPrompt, array $historyMessages, array $attachments = []): array
    {
        if (empty($cfg['enabled'])) {
            return self::fail('ai_disabled', 'NETPRO AI is currently disabled by the administrator.', 503);
        }
        if (empty($cfg['configured'])) {
            return self::fail(
                'provider_unconfigured',
                'NETPRO AI is not configured yet. Set AI_API_KEY in backend/.env or configure it in Admin -> AI Management.',
                503
            );
        }

        $provider = (string) ($cfg['provider'] ?? 'gemini');
        $start = microtime(true);

        $result = match ($provider) {
            'openai_compatible', 'openai' => self::callOpenAiCompatible($cfg, $systemPrompt, $historyMessages, $attachments),
            'ollama' => self::callOllama($cfg, $systemPrompt, $historyMessages),
            default => self::callGemini($cfg, $systemPrompt, $historyMessages, $attachments),
        };

        $result['latency_ms'] = (int) round((microtime(true) - $start) * 1000);
        return $result;
    }

    /**
     * Execute SSE streaming request if provider supports it; invokes $onDelta($textChunk).
     */
    public static function stream(array $cfg, string $systemPrompt, array $historyMessages, callable $onDelta, array $attachments = []): array
    {
        if (empty($cfg['enabled'])) {
            return self::fail('ai_disabled', 'NETPRO AI is currently disabled by the administrator.', 503);
        }
        if (empty($cfg['configured'])) {
            return self::fail(
                'provider_unconfigured',
                'NETPRO AI is not configured yet. Set AI_API_KEY in backend/.env or configure it in Admin -> AI Management.',
                503
            );
        }

        $provider = (string) ($cfg['provider'] ?? 'gemini');
        $start = microtime(true);

        $result = match ($provider) {
            'openai_compatible', 'openai' => self::streamOpenAiCompatible($cfg, $systemPrompt, $historyMessages, $onDelta, $attachments),
            'ollama' => self::callOllama($cfg, $systemPrompt, $historyMessages, $onDelta),
            default => self::streamGemini($cfg, $systemPrompt, $historyMessages, $onDelta, $attachments),
        };

        $result['latency_ms'] = (int) round((microtime(true) - $start) * 1000);
        return $result;
    }

    private static function callGemini(array $cfg, string $systemPrompt, array $historyMessages, array $attachments): array
    {
        $model = rawurlencode((string) $cfg['model']);
        $base = rtrim((string) ($cfg['base_url'] ?: 'https://generativelanguage.googleapis.com'), '/');
        $url = "{$base}/v1beta/models/{$model}:generateContent";

        $payload = self::buildGeminiPayload($systemPrompt, $historyMessages, $attachments);
        $res = self::httpJsonPost($url, $payload, [
            'x-goog-api-key: ' . $cfg['api_key'],
        ], (int) $cfg['timeout_seconds'], (string) $cfg['api_key']);

        if (!$res['ok']) {
            return $res;
        }

        $data = $res['json'];
        $parts = $data['candidates'][0]['content']['parts'] ?? [];
        $text = '';
        foreach ($parts as $part) {
            if (isset($part['text'])) {
                $text .= (string) $part['text'];
            }
        }
        if (trim($text) === '') {
            return self::fail('malformed_response', 'AI provider returned an empty or unsupported response structure.', 502);
        }

        return [
            'ok' => true,
            'content' => $text,
            'input_tokens' => (int) ($data['usageMetadata']['promptTokenCount'] ?? 0),
            'output_tokens' => (int) ($data['usageMetadata']['candidatesTokenCount'] ?? 0),
            'error_code' => null,
            'error_message' => null,
            'http_status' => 200,
        ];
    }

    private static function streamGemini(array $cfg, string $systemPrompt, array $historyMessages, callable $onDelta, array $attachments): array
    {
        $model = rawurlencode((string) $cfg['model']);
        $base = rtrim((string) ($cfg['base_url'] ?: 'https://generativelanguage.googleapis.com'), '/');
        $url = "{$base}/v1beta/models/{$model}:streamGenerateContent?alt=sse";

        $payload = self::buildGeminiPayload($systemPrompt, $historyMessages, $attachments);
        $fullText = '';
        $inTok = 0;
        $outTok = 0;
        $buffer = '';

        $res = self::httpStreamPost($url, $payload, [
            'x-goog-api-key: ' . $cfg['api_key'],
        ], (int) $cfg['timeout_seconds'], (string) $cfg['api_key'], static function (string $chunk) use (&$buffer, &$fullText, &$inTok, &$outTok, $onDelta): void {
            $buffer .= $chunk;
            while (($pos = strpos($buffer, "\n")) !== false) {
                $line = trim(substr($buffer, 0, $pos));
                $buffer = substr($buffer, $pos + 1);
                if (!str_starts_with($line, 'data:')) {
                    continue;
                }
                $jsonStr = trim(substr($line, 5));
                if ($jsonStr === '' || $jsonStr === '[DONE]') {
                    continue;
                }
                $evt = json_decode($jsonStr, true);
                if (!is_array($evt)) {
                    continue;
                }
                $parts = $evt['candidates'][0]['content']['parts'] ?? [];
                foreach ($parts as $p) {
                    if (isset($p['text']) && $p['text'] !== '') {
                        $delta = (string) $p['text'];
                        $fullText .= $delta;
                        $onDelta($delta);
                    }
                }
                if (isset($evt['usageMetadata'])) {
                    $inTok = (int) ($evt['usageMetadata']['promptTokenCount'] ?? $inTok);
                    $outTok = (int) ($evt['usageMetadata']['candidatesTokenCount'] ?? $outTok);
                }
            }
        });

        if (!$res['ok']) {
            return $res;
        }
        if (trim($fullText) === '') {
            return self::fail('malformed_response', 'Streaming completed with empty response content.', 502);
        }

        return [
            'ok' => true,
            'content' => $fullText,
            'input_tokens' => $inTok,
            'output_tokens' => $outTok,
            'error_code' => null,
            'error_message' => null,
            'http_status' => 200,
        ];
    }

    private static function buildGeminiPayload(string $systemPrompt, array $historyMessages, array $attachments): array
    {
        $contents = [];
        $total = count($historyMessages);
        foreach ($historyMessages as $idx => $msg) {
            $role = ($msg['sender_type'] ?? 'user') === 'assistant' ? 'model' : 'user';
            $parts = [['text' => (string) $msg['message_content']]];
            // Include inline images on the latest user turn only when safe image bytes were supplied
            if ($idx === $total - 1 && $role === 'user' && !empty($attachments)) {
                foreach ($attachments as $att) {
                    if (!empty($att['image_base64']) && !empty($att['mime_type'])) {
                        $parts[] = [
                            'inline_data' => [
                                'mime_type' => $att['mime_type'],
                                'data' => $att['image_base64'],
                            ],
                        ];
                    }
                }
            }
            $contents[] = ['role' => $role, 'parts' => $parts];
        }

        return [
            'systemInstruction' => [
                'parts' => [['text' => $systemPrompt]],
            ],
            'contents' => $contents,
            'generationConfig' => [
                'temperature' => 0.4,
                'maxOutputTokens' => 2048,
            ],
        ];
    }

    private static function callOpenAiCompatible(array $cfg, string $systemPrompt, array $historyMessages, array $attachments): array
    {
        $base = rtrim((string) ($cfg['base_url'] ?: 'https://api.openai.com/v1'), '/');
        $url = str_ends_with($base, '/chat/completions') ? $base : "{$base}/chat/completions";

        $messages = [['role' => 'system', 'content' => $systemPrompt]];
        foreach ($historyMessages as $msg) {
            $role = ($msg['sender_type'] ?? 'user') === 'assistant' ? 'assistant' : 'user';
            $messages[] = ['role' => $role, 'content' => (string) $msg['message_content']];
        }

        $res = self::httpJsonPost($url, [
            'model' => (string) $cfg['model'],
            'messages' => $messages,
            'temperature' => 0.4,
            'max_tokens' => 2048,
        ], [
            'Authorization: Bearer ' . $cfg['api_key'],
        ], (int) $cfg['timeout_seconds'], (string) $cfg['api_key']);

        if (!$res['ok']) {
            return $res;
        }

        $data = $res['json'];
        $text = $data['choices'][0]['message']['content'] ?? '';
        if (!is_string($text) || trim($text) === '') {
            return self::fail('malformed_response', 'OpenAI-compatible provider returned no message content.', 502);
        }

        return [
            'ok' => true,
            'content' => $text,
            'input_tokens' => (int) ($data['usage']['prompt_tokens'] ?? 0),
            'output_tokens' => (int) ($data['usage']['completion_tokens'] ?? 0),
            'error_code' => null,
            'error_message' => null,
            'http_status' => 200,
        ];
    }

    private static function streamOpenAiCompatible(array $cfg, string $systemPrompt, array $historyMessages, callable $onDelta, array $attachments): array
    {
        $base = rtrim((string) ($cfg['base_url'] ?: 'https://api.openai.com/v1'), '/');
        $url = str_ends_with($base, '/chat/completions') ? $base : "{$base}/chat/completions";

        $messages = [['role' => 'system', 'content' => $systemPrompt]];
        foreach ($historyMessages as $msg) {
            $role = ($msg['sender_type'] ?? 'user') === 'assistant' ? 'assistant' : 'user';
            $messages[] = ['role' => $role, 'content' => (string) $msg['message_content']];
        }

        $fullText = '';
        $inTok = 0;
        $outTok = 0;
        $buffer = '';

        $res = self::httpStreamPost($url, [
            'model' => (string) $cfg['model'],
            'messages' => $messages,
            'temperature' => 0.4,
            'max_tokens' => 2048,
            'stream' => true,
        ], [
            'Authorization: Bearer ' . $cfg['api_key'],
        ], (int) $cfg['timeout_seconds'], (string) $cfg['api_key'], static function (string $chunk) use (&$buffer, &$fullText, &$inTok, &$outTok, $onDelta): void {
            $buffer .= $chunk;
            while (($pos = strpos($buffer, "\n")) !== false) {
                $line = trim(substr($buffer, 0, $pos));
                $buffer = substr($buffer, $pos + 1);
                if (!str_starts_with($line, 'data:')) {
                    continue;
                }
                $jsonStr = trim(substr($line, 5));
                if ($jsonStr === '' || $jsonStr === '[DONE]') {
                    continue;
                }
                $evt = json_decode($jsonStr, true);
                if (!is_array($evt)) {
                    continue;
                }
                $delta = $evt['choices'][0]['delta']['content'] ?? '';
                if (is_string($delta) && $delta !== '') {
                    $fullText .= $delta;
                    $onDelta($delta);
                }
                if (isset($evt['usage'])) {
                    $inTok = (int) ($evt['usage']['prompt_tokens'] ?? $inTok);
                    $outTok = (int) ($evt['usage']['completion_tokens'] ?? $outTok);
                }
            }
        });

        if (!$res['ok']) {
            return $res;
        }
        if (trim($fullText) === '') {
            return self::fail('malformed_response', 'Streaming completed with empty response content.', 502);
        }

        return [
            'ok' => true,
            'content' => $fullText,
            'input_tokens' => $inTok,
            'output_tokens' => $outTok,
            'error_code' => null,
            'error_message' => null,
            'http_status' => 200,
        ];
    }

    private static function callOllama(array $cfg, string $systemPrompt, array $historyMessages, ?callable $onDelta = null): array
    {
        $base = rtrim((string) ($cfg['base_url'] ?: 'http://127.0.0.1:11434'), '/');
        $url = "{$base}/api/chat";
        $messages = [['role' => 'system', 'content' => $systemPrompt]];
        foreach ($historyMessages as $msg) {
            $messages[] = [
                'role' => ($msg['sender_type'] ?? 'user') === 'assistant' ? 'assistant' : 'user',
                'content' => (string) $msg['message_content'],
            ];
        }

        $res = self::httpJsonPost($url, [
            'model' => (string) $cfg['model'],
            'messages' => $messages,
            'stream' => false,
        ], [], (int) $cfg['timeout_seconds'], '');

        if (!$res['ok']) {
            return $res;
        }
        $data = $res['json'];
        $text = $data['message']['content'] ?? '';
        if (!is_string($text) || trim($text) === '') {
            return self::fail('malformed_response', 'Ollama returned empty response content.', 502);
        }
        if ($onDelta !== null) {
            $onDelta($text);
        }

        return [
            'ok' => true,
            'content' => $text,
            'input_tokens' => (int) ($data['prompt_eval_count'] ?? 0),
            'output_tokens' => (int) ($data['eval_count'] ?? 0),
            'error_code' => null,
            'error_message' => null,
            'http_status' => 200,
        ];
    }

    private static function httpJsonPost(string $url, array $payload, array $extraHeaders, int $timeoutSeconds, string $secretToRedact): array
    {
        if (!function_exists('curl_init')) {
            return self::fail('curl_unavailable', 'Outbound cURL extension is unavailable on this PHP server.', 503);
        }
        $ch = curl_init($url);
        if ($ch === false) {
            return self::fail('curl_init_failed', 'Unable to initialize outbound HTTP request.', 500);
        }

        $headers = array_merge(['Content-Type: application/json', 'Accept: application/json'], $extraHeaders);
        curl_setopt_array($ch, [
            CURLOPT_POST => true,
            CURLOPT_POSTFIELDS => json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
            CURLOPT_HTTPHEADER => $headers,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_FOLLOWLOCATION => false,
            CURLOPT_MAXREDIRS => 0,
            CURLOPT_PROTOCOLS => CURLPROTO_HTTP | CURLPROTO_HTTPS,
            CURLOPT_SSL_VERIFYPEER => true,
            CURLOPT_SSL_VERIFYHOST => 2,
            CURLOPT_TIMEOUT => $timeoutSeconds,
            CURLOPT_CONNECTTIMEOUT => min(10, $timeoutSeconds),
        ]);

        $raw = curl_exec($ch);
        $curlErrno = curl_errno($ch);
        $curlError = curl_error($ch);
        $httpCode = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);

        if ($raw === false || $curlErrno !== 0) {
            $safeErr = str_replace($secretToRedact, '[REDACTED]', $curlError);
            if ($curlErrno === CURLE_OPERATION_TIMEDOUT) {
                return self::fail('provider_timeout', 'AI provider request timed out. Please retry.', 504);
            }
            return self::fail('provider_unreachable', "Unable to reach AI provider: {$safeErr}", 502);
        }

        if ($httpCode === 401 || $httpCode === 403) {
            return self::fail('invalid_api_key', 'AI provider rejected the configured API key or permissions.', 502);
        }
        if ($httpCode === 429) {
            return self::fail('provider_rate_limited', 'AI provider quota exhausted or rate limit reached. Please wait and retry.', 429);
        }
        if ($httpCode >= 400) {
            $decodedErr = json_decode((string) $raw, true);
            $msg = $decodedErr['error']['message'] ?? "AI provider returned HTTP {$httpCode}.";
            $msg = str_replace($secretToRedact, '[REDACTED]', (string) $msg);
            return self::fail('provider_http_error', $msg, 502);
        }

        $decoded = json_decode((string) $raw, true);
        if (!is_array($decoded)) {
            return self::fail('malformed_response', 'AI provider returned invalid JSON response.', 502);
        }

        return ['ok' => true, 'json' => $decoded];
    }

    private static function httpStreamPost(string $url, array $payload, array $extraHeaders, int $timeoutSeconds, string $secretToRedact, callable $onChunk): array
    {
        if (!function_exists('curl_init')) {
            return self::fail('curl_unavailable', 'Outbound cURL extension is unavailable on this PHP server.', 503);
        }
        $ch = curl_init($url);
        if ($ch === false) {
            return self::fail('curl_init_failed', 'Unable to initialize streaming HTTP request.', 500);
        }

        $headers = array_merge(['Content-Type: application/json', 'Accept: text/event-stream'], $extraHeaders);
        $errorBody = '';
        $statusCode = 0;

        curl_setopt_array($ch, [
            CURLOPT_POST => true,
            CURLOPT_POSTFIELDS => json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
            CURLOPT_HTTPHEADER => $headers,
            CURLOPT_RETURNTRANSFER => false,
            CURLOPT_FOLLOWLOCATION => false,
            CURLOPT_MAXREDIRS => 0,
            CURLOPT_PROTOCOLS => CURLPROTO_HTTP | CURLPROTO_HTTPS,
            CURLOPT_SSL_VERIFYPEER => true,
            CURLOPT_SSL_VERIFYHOST => 2,
            CURLOPT_TIMEOUT => $timeoutSeconds,
            CURLOPT_CONNECTTIMEOUT => min(10, $timeoutSeconds),
            CURLOPT_HEADERFUNCTION => static function ($curl, string $headerLine) use (&$statusCode): int {
                if (preg_match('#^HTTP/\S+\s+(\d+)#', $headerLine, $m)) {
                    $statusCode = (int) $m[1];
                }
                return strlen($headerLine);
            },
            CURLOPT_WRITEFUNCTION => static function ($curl, string $data) use (&$statusCode, &$errorBody, $onChunk): int {
                if ($statusCode >= 400) {
                    $errorBody .= $data;
                    return strlen($data);
                }
                $onChunk($data);
                return strlen($data);
            },
        ]);

        curl_exec($ch);
        $curlErrno = curl_errno($ch);
        $curlError = curl_error($ch);
        $httpCode = $statusCode > 0 ? $statusCode : (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);

        if ($curlErrno !== 0) {
            $safeErr = str_replace($secretToRedact, '[REDACTED]', $curlError);
            return self::fail('provider_unreachable', "Streaming connection failed: {$safeErr}", 502);
        }
        if ($httpCode === 401 || $httpCode === 403) {
            return self::fail('invalid_api_key', 'AI provider rejected the configured API key.', 502);
        }
        if ($httpCode === 429) {
            return self::fail('provider_rate_limited', 'AI provider quota or rate limit reached.', 429);
        }
        if ($httpCode >= 400) {
            $decodedErr = json_decode($errorBody, true);
            $msg = $decodedErr['error']['message'] ?? "AI provider streaming error (HTTP {$httpCode}).";
            return self::fail('provider_http_error', str_replace($secretToRedact, '[REDACTED]', (string) $msg), 502);
        }

        return ['ok' => true];
    }

    private static function fail(string $code, string $message, int $httpStatus): array
    {
        return [
            'ok' => false,
            'content' => '',
            'input_tokens' => 0,
            'output_tokens' => 0,
            'error_code' => $code,
            'error_message' => $message,
            'http_status' => $httpStatus,
            'latency_ms' => 0,
        ];
    }
}
