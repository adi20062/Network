<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Core\AuthContext;
use App\Core\Database;
use App\Core\Request;
use App\Core\Response;
use App\Services\AiChatService;
use App\Services\AiConfigService;
use App\Services\AiKnowledgeService;
use App\Services\AiProviderClient;
use App\Services\AuditService;
use PDO;

/**
 * Handles NETPRO AI endpoints: status, usage, conversations CRUD, attachments, RAG-augmented chat, and feedback.
 */
final class AiChatController
{
    private static array $config = [];

    public static function setConfig(array $config): void
    {
        self::$config = $config;
    }

    public static function status(Request $request): void
    {
        Response::ok('NETPRO AI status retrieved.', AiConfigService::getPublicStatus(self::$config));
    }

    public static function usage(Request $request): void
    {
        $cfg = AiConfigService::getRuntimeConfig(self::$config);
        $user = AuthContext::user();
        $userId = AuthContext::id();
        Response::ok('AI usage quota retrieved.', AiChatService::getDailyUsageSummary($userId, $user, $request, $cfg));
    }

    public static function listConversations(Request $request): void
    {
        $userId = AuthContext::id();
        $guestHash = $userId === null ? AiChatService::resolveOrCreateGuestTokenHash(true) : null;

        $search = $request->queryString('search', '');
        $rawLimit = $request->query('limit', 20);
        $rawOffset = $request->query('offset', 0);
        $limit = max(1, min(50, is_scalar($rawLimit) ? (int) $rawLimit : 20));
        $offset = max(0, is_scalar($rawOffset) ? (int) $rawOffset : 0);

        $pdo = Database::connection();
        $where = $userId !== null ? 'c.user_id = :uid AND c.is_archived = 0' : 'c.user_id IS NULL AND c.guest_token_hash = :gh AND c.is_archived = 0';
        $params = $userId !== null ? ['uid' => $userId] : ['gh' => $guestHash];

        if ($search !== '') {
            $where .= ' AND (c.title LIKE :q1 OR EXISTS (SELECT 1 FROM ai_messages m WHERE m.conversation_id = c.id AND m.message_content LIKE :q2))';
            $params['q1'] = '%' . $search . '%';
            $params['q2'] = '%' . $search . '%';
        }

        $sql = "SELECT c.id, c.uuid, c.title, c.mode, c.context_page, c.context_entity, c.created_at, c.updated_at,
                       (SELECT COUNT(*) FROM ai_messages m WHERE m.conversation_id = c.id) AS message_count
                FROM ai_conversations c
                WHERE {$where}
                ORDER BY c.updated_at DESC
                LIMIT :lim OFFSET :off";
        $stmt = $pdo->prepare($sql);
        foreach ($params as $k => $v) {
            $stmt->bindValue($k, $v);
        }
        $stmt->bindValue('lim', $limit, PDO::PARAM_INT);
        $stmt->bindValue('off', $offset, PDO::PARAM_INT);
        $stmt->execute();

        $items = $stmt->fetchAll(PDO::FETCH_ASSOC) ?: [];
        foreach ($items as &$item) {
            $item['id'] = (int) $item['id'];
            $item['message_count'] = (int) $item['message_count'];
        }

        Response::ok('Conversations retrieved.', ['items' => $items]);
    }

    public static function createConversation(Request $request): void
    {
        $userId = AuthContext::id();
        $guestHash = $userId === null ? AiChatService::resolveOrCreateGuestTokenHash(true) : null;
        $data = $request->body();

        $conv = AiChatService::createConversation(
            $userId,
            $guestHash,
            Request::safeString($data['title'] ?? null, 'New NETPRO AI Chat') ?: 'New NETPRO AI Chat',
            Request::safeString($data['mode'] ?? null, 'standard') ?: 'standard',
            isset($data['context_page']) && is_scalar($data['context_page']) ? (string) $data['context_page'] : null,
            isset($data['context_entity']) && is_scalar($data['context_entity']) ? (string) $data['context_entity'] : null
        );

        Response::created('Conversation created.', ['conversation' => $conv]);
    }

    public static function showConversation(Request $request): void
    {
        $convId = (int) $request->param('id');
        $userId = AuthContext::id();
        $guestHash = $userId === null ? AiChatService::resolveOrCreateGuestTokenHash(false) : null;

        $conv = AiChatService::getOwnedConversation($convId, $userId, $guestHash);
        if (!$conv) {
            Response::error('Conversation not found or access denied.', 404);
        }

        $messages = AiChatService::listConversationMessages($convId, 80);
        Response::ok('Conversation loaded.', [
            'conversation' => $conv,
            'messages' => $messages,
        ]);
    }

    public static function updateConversation(Request $request): void
    {
        $convId = (int) $request->param('id');
        $userId = AuthContext::id();
        $guestHash = $userId === null ? AiChatService::resolveOrCreateGuestTokenHash(false) : null;

        $conv = AiChatService::getOwnedConversation($convId, $userId, $guestHash);
        if (!$conv) {
            Response::error('Conversation not found or access denied.', 404);
        }

        $data = $request->body();
        $title = isset($data['title']) && is_scalar($data['title']) ? mb_substr(trim((string) $data['title']), 0, 180) : $conv['title'];
        $mode = isset($data['mode']) && is_scalar($data['mode']) && in_array((string) $data['mode'], AiChatService::VALID_MODES, true)
            ? (string) $data['mode']
            : $conv['mode'];

        if ($title === '') {
            Response::error('Conversation title cannot be empty.', 422);
        }

        Database::connection()
            ->prepare('UPDATE ai_conversations SET title = :title, mode = :mode WHERE id = :id')
            ->execute(['title' => $title, 'mode' => $mode, 'id' => $convId]);

        Response::ok('Conversation updated.', [
            'conversation' => AiChatService::getOwnedConversation($convId, $userId, $guestHash),
        ]);
    }

    public static function deleteConversation(Request $request): void
    {
        $convId = (int) $request->param('id');
        $userId = AuthContext::id();
        $guestHash = $userId === null ? AiChatService::resolveOrCreateGuestTokenHash(false) : null;

        $conv = AiChatService::getOwnedConversation($convId, $userId, $guestHash);
        if (!$conv) {
            Response::error('Conversation not found or access denied.', 404);
        }

        Database::connection()->prepare('DELETE FROM ai_conversations WHERE id = :id')->execute(['id' => $convId]);
        if ($userId !== null) {
            AuditService::recordAudit($userId, $convId, 'ai.conversation_deleted', 'Deleted AI conversation', 'success', $request);
        }
        Response::ok('Conversation deleted.');
    }

    public static function uploadAttachment(Request $request): void
    {
        $userId = AuthContext::id();
        if ($userId === null) {
            Response::error('Sign in to attach code or files for analysis.', 401);
        }

        if (empty($_FILES['file']) || !is_array($_FILES['file'])) {
            Response::error('No file uploaded.', 422);
        }
        $file = $_FILES['file'];
        if (($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
            Response::error('File upload failed.', 422);
        }

        $size = (int) ($file['size'] ?? 0);
        if ($size <= 0 || $size > 2 * 1024 * 1024) {
            Response::error('Attachment must be non-empty and up to 2 MB.', 422);
        }

        $origName = basename((string) ($file['name'] ?? 'attachment.txt'));
        $ext = strtolower(pathinfo($origName, PATHINFO_EXTENSION));
        $textExts = ['txt', 'md', 'json', 'csv', 'log', 'php', 'js', 'jsx', 'py', 'c', 'cpp', 'h', 'java', 'sql', 'html', 'css', 'yaml', 'yml', 'xml', 'sh'];
        $imageExts = ['png', 'jpg', 'jpeg', 'webp'];

        if (!in_array($ext, array_merge($textExts, $imageExts, ['pdf']), true)) {
            Response::error('Unsupported file type. Allowed: code/text files, JSON/CSV/MD, PNG/JPEG/WEBP images, and PDF metadata check.', 422);
        }

        $finfo = new \finfo(FILEINFO_MIME_TYPE);
        $mime = (string) $finfo->file($file['tmp_name']);
        $extractedText = null;

        if (in_array($ext, $textExts, true)) {
            $raw = file_get_contents($file['tmp_name']);
            $extractedText = $raw !== false ? mb_substr($raw, 0, 12000) : null;
        } elseif (in_array($ext, $imageExts, true)) {
            $info = @getimagesize($file['tmp_name']);
            if ($info === false || !in_array($mime, ['image/png', 'image/jpeg', 'image/webp'], true)) {
                Response::error('Invalid image file.', 422);
            }
        } elseif ($ext === 'pdf') {
            if ($mime !== 'application/pdf') {
                Response::error('Invalid PDF file signature.', 422);
            }
            $extractedText = null; // Honest: no PDF parser installed on server; inform client cleanly
        }

        $storageDir = dirname(__DIR__, 3) . DIRECTORY_SEPARATOR . 'uploads' . DIRECTORY_SEPARATOR . 'ai_attachments';
        if (!is_dir($storageDir)) {
            mkdir($storageDir, 0755, true);
        }
        $storedName = bin2hex(random_bytes(16)) . '.' . $ext;
        if (!move_uploaded_file($file['tmp_name'], $storageDir . DIRECTORY_SEPARATOR . $storedName)) {
            Response::error('Failed to persist uploaded file.', 500);
        }

        $uuid = bin2hex(random_bytes(16));
        $uuidFmt = sprintf('%s-%s-%s-%s-%s', substr($uuid, 0, 8), substr($uuid, 8, 4), substr($uuid, 12, 4), substr($uuid, 16, 4), substr($uuid, 20, 12));

        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'INSERT INTO ai_attachments (uuid, user_id, original_filename, stored_filename, mime_type, file_size, extracted_text)
             VALUES (:uuid, :uid, :orig, :stored, :mime, :sz, :txt)'
        );
        $stmt->execute([
            'uuid' => $uuidFmt,
            'uid' => $userId,
            'orig' => mb_substr($origName, 0, 250),
            'stored' => $storedName,
            'mime' => $mime,
            'sz' => $size,
            'txt' => $extractedText,
        ]);

        Response::created('Attachment uploaded cleanly.', [
            'attachment' => [
                'id' => (int) $pdo->lastInsertId(),
                'original_filename' => $origName,
                'mime_type' => $mime,
                'file_size' => $size,
                'text_extracted' => $extractedText !== null,
                'note' => $ext === 'pdf'
                    ? 'PDF uploaded securely, but server-side PDF text extraction is unavailable without a PDF parser.'
                    : null,
            ],
        ]);
    }

    public static function chat(Request $request): void
    {
        $cfg = AiConfigService::getRuntimeConfig(self::$config);
        $user = AuthContext::user();
        $userId = AuthContext::id();
        $guestHash = $userId === null ? AiChatService::resolveOrCreateGuestTokenHash(true) : null;

        if ($userId === null && empty($cfg['guest_enabled'])) {
            Response::error('Sign in to use NETPRO AI.', 401);
        }

        if (empty($cfg['enabled'])) {
            AiChatService::recordUsageLog($userId, $request, $cfg, 0, 0, 'unconfigured', 'ai_disabled', 'AI disabled by admin');
            Response::error('NETPRO AI is currently disabled by an administrator.', 503);
        }

        $data = $request->body();
        $prompt = trim((string) ($data['message'] ?? ''));
        $mode = trim((string) ($data['mode'] ?? 'standard'));
        if (!in_array($mode, AiChatService::VALID_MODES, true)) {
            $mode = 'standard';
        }
        $convId = isset($data['conversation_id']) && is_numeric($data['conversation_id']) ? (int) $data['conversation_id'] : null;
        $contextPage = isset($data['context_page']) ? trim((string) $data['context_page']) : null;
        $contextEntity = isset($data['context_entity']) ? trim((string) $data['context_entity']) : null;
        $attachmentIds = is_array($data['attachment_ids'] ?? null) ? array_map('intval', $data['attachment_ids']) : [];
        $wantStream = filter_var($data['stream'] ?? false, FILTER_VALIDATE_BOOLEAN) && !empty($cfg['streaming_enabled']);
        $regenerate = filter_var($data['regenerate'] ?? false, FILTER_VALIDATE_BOOLEAN);

        if ($prompt === '' && !$regenerate) {
            Response::error('Message cannot be empty.', 422);
        }
        if (mb_strlen($prompt) > (int) $cfg['max_input_chars']) {
            Response::error("Message exceeds maximum allowed length of {$cfg['max_input_chars']} characters.", 422);
        }

        // Enforce daily quota policy
        $quota = AiChatService::getDailyUsageSummary($userId, $user, $request, $cfg);
        if ($quota['daily_limit'] <= 0 || $quota['remaining_today'] <= 0) {
            AiChatService::recordUsageLog($userId, $request, $cfg, 0, 0, 'quota_exceeded', 'daily_quota_reached', 'Daily AI request quota reached');
            Response::error("Daily AI request limit ({$quota['daily_limit']}) reached. Please try again tomorrow.", 429);
        }

        // Load or create strictly-owned conversation
        $conv = null;
        if ($convId !== null && $convId > 0) {
            $conv = AiChatService::getOwnedConversation($convId, $userId, $guestHash);
            if (!$conv) {
                Response::error('Conversation not found or access denied.', 403);
            }
        } else {
            $autoTitle = mb_substr(preg_replace('/\s+/', ' ', $prompt) ?: 'New NETPRO AI Chat', 0, 80);
            $conv = AiChatService::createConversation($userId, $guestHash, $autoTitle, $mode, $contextPage, $contextEntity);
            $convId = (int) $conv['id'];
        }

        // Handle optional owned attachments
        $attachments = self::loadOwnedAttachments($attachmentIds, $userId);

        // Save incoming user turn (unless regenerating last turn)
        $userMessageRow = null;
        if (!$regenerate) {
            $userMessageRow = AiChatService::saveMessage($convId, 'user', $prompt, $mode);
        } else {
            // Find last user message in owned conversation
            $msgs = AiChatService::listConversationMessages($convId, 40);
            for ($i = count($msgs) - 1; $i >= 0; $i--) {
                if ($msgs[$i]['sender_type'] === 'user') {
                    $prompt = (string) $msgs[$i]['message_content'];
                    break;
                }
            }
        }

        // Retrieve RAG context & sliding conversation memory window
        $rag = AiKnowledgeService::retrieveContext($prompt, $contextPage ?: ($conv['context_page'] ?? null), $contextEntity ?: ($conv['context_entity'] ?? null));
        $history = AiChatService::listConversationMessages($convId, 60);
        $windowLimit = (int) $cfg['max_context_messages'];
        if (count($history) > $windowLimit) {
            $history = array_slice($history, -$windowLimit);
        }

        $systemPrompt = AiChatService::buildSystemPrompt(
            $mode,
            $contextPage ?: ($conv['context_page'] ?? null),
            $contextEntity ?: ($conv['context_entity'] ?? null),
            $rag['context_text'],
            $conv['summary'] ?? null,
            $attachments
        );

        // Streaming path vs standard JSON response
        if ($wantStream) {
            self::handleStreamingResponse($cfg, $userId, $request, $conv, $convId, $mode, $systemPrompt, $history, $attachments, $rag, $userMessageRow);
            return;
        }

        $aiResult = AiProviderClient::complete($cfg, $systemPrompt, $history, $attachments);
        if (!$aiResult['ok']) {
            $usageStatus = match ($aiResult['error_code']) {
                'provider_unconfigured', 'ai_disabled' => 'unconfigured',
                'provider_rate_limited' => 'rate_limited',
                default => 'failed',
            };
            AiChatService::recordUsageLog(
                $userId,
                $request,
                $cfg,
                0,
                0,
                $usageStatus,
                $aiResult['error_code'],
                $aiResult['error_message'],
                $aiResult['latency_ms'] ?? null
            );
            Response::error($aiResult['error_message'] ?: 'AI provider failed.', (int) ($aiResult['http_status'] ?? 502));
        }

        $assistantMsg = AiChatService::saveMessage(
            $convId,
            'assistant',
            $aiResult['content'],
            $mode,
            $rag['sources'],
            (int) $aiResult['input_tokens'],
            (int) $aiResult['output_tokens'],
            $cfg['provider'],
            $cfg['model'],
            'completed'
        );

        AiChatService::recordUsageLog(
            $userId,
            $request,
            $cfg,
            (int) $aiResult['input_tokens'],
            (int) $aiResult['output_tokens'],
            'success',
            null,
            null,
            $aiResult['latency_ms'] ?? null
        );

        $updatedQuota = AiChatService::getDailyUsageSummary($userId, $user, $request, $cfg);

        Response::ok('NETPRO AI response generated.', [
            'conversation' => AiChatService::getOwnedConversation($convId, $userId, $guestHash),
            'user_message' => $userMessageRow,
            'assistant_message' => $assistantMsg,
            'sources' => $rag['sources'],
            'retrieval_method' => $rag['retrieval_method'],
            'usage' => $updatedQuota,
        ]);
    }

    public static function feedback(Request $request): void
    {
        $userId = AuthContext::id();
        if ($userId === null) {
            Response::error('Authentication required to submit feedback.', 401);
        }

        $data = $request->body();
        $msgId = (int) ($data['message_id'] ?? 0);
        $type = trim((string) ($data['feedback_type'] ?? ''));
        $text = isset($data['feedback_text']) ? mb_substr(trim((string) $data['feedback_text']), 0, 500) : null;

        if ($msgId <= 0 || !in_array($type, ['helpful', 'not_helpful', 'report'], true)) {
            Response::error('Valid message_id and feedback_type (helpful | not_helpful | report) are required.', 422);
        }

        // Verify ownership through parent conversation
        $pdo = Database::connection();
        $check = $pdo->prepare(
            'SELECT m.id FROM ai_messages m
             INNER JOIN ai_conversations c ON c.id = m.conversation_id
             WHERE m.id = :mid AND c.user_id = :uid
             LIMIT 1'
        );
        $check->execute(['mid' => $msgId, 'uid' => $userId]);
        if (!$check->fetch()) {
            Response::error('Message not found or access denied.', 404);
        }

        $stmt = $pdo->prepare(
            'INSERT INTO ai_feedback (user_id, message_id, feedback_type, feedback_text)
             VALUES (:uid, :mid, :ft, :txt)
             ON DUPLICATE KEY UPDATE feedback_type = VALUES(feedback_type), feedback_text = VALUES(feedback_text)'
        );
        $stmt->execute([
            'uid' => $userId,
            'mid' => $msgId,
            'ft' => $type,
            'txt' => $text,
        ]);

        Response::ok('Feedback recorded. Thank you!');
    }

    private static function loadOwnedAttachments(array $attachmentIds, ?int $userId): array
    {
        if (empty($attachmentIds) || $userId === null) {
            return [];
        }
        $pdo = Database::connection();
        $storageDir = dirname(__DIR__, 3) . DIRECTORY_SEPARATOR . 'uploads' . DIRECTORY_SEPARATOR . 'ai_attachments';
        $out = [];
        $stmt = $pdo->prepare('SELECT * FROM ai_attachments WHERE id = :id AND user_id = :uid LIMIT 1');
        foreach (array_slice($attachmentIds, 0, 3) as $aid) {
            $stmt->execute(['id' => $aid, 'uid' => $userId]);
            $row = $stmt->fetch(PDO::FETCH_ASSOC);
            if (!$row) {
                continue;
            }
            if (str_starts_with((string) $row['mime_type'], 'image/')) {
                $path = $storageDir . DIRECTORY_SEPARATOR . $row['stored_filename'];
                if (is_file($path)) {
                    $row['image_base64'] = base64_encode((string) file_get_contents($path));
                }
            }
            $out[] = $row;
        }
        return $out;
    }

    private static function handleStreamingResponse(
        array $cfg,
        ?int $userId,
        Request $request,
        array $conv,
        int $convId,
        string $mode,
        string $systemPrompt,
        array $history,
        array $attachments,
        array $rag,
        ?array $userMessageRow
    ): void {
        while (ob_get_level() > 0) {
            ob_end_flush();
        }
        header('Content-Type: text/event-stream; charset=utf-8');
        header('Cache-Control: no-cache, no-transform');
        header('X-Accel-Buffering: no');

        $emit = static function (string $event, array $payload): void {
            echo "event: {$event}\n";
            echo 'data: ' . json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) . "\n\n";
            @flush();
        };

        $emit('meta', [
            'conversation' => $conv,
            'user_message' => $userMessageRow,
            'sources' => $rag['sources'],
            'retrieval_method' => $rag['retrieval_method'],
        ]);

        $res = AiProviderClient::stream($cfg, $systemPrompt, $history, static function (string $delta) use ($emit): void {
            $emit('delta', ['text' => $delta]);
        }, $attachments);

        if (!$res['ok']) {
            $usageStatus = match ($res['error_code']) {
                'provider_unconfigured', 'ai_disabled' => 'unconfigured',
                'provider_rate_limited' => 'rate_limited',
                default => 'failed',
            };
            AiChatService::recordUsageLog($userId, $request, $cfg, 0, 0, $usageStatus, $res['error_code'], $res['error_message'], $res['latency_ms'] ?? null);
            $emit('error', ['message' => $res['error_message'], 'code' => $res['error_code']]);
            exit;
        }

        $assistantMsg = AiChatService::saveMessage(
            $convId,
            'assistant',
            $res['content'],
            $mode,
            $rag['sources'],
            (int) $res['input_tokens'],
            (int) $res['output_tokens'],
            $cfg['provider'],
            $cfg['model'],
            'completed'
        );
        AiChatService::recordUsageLog($userId, $request, $cfg, (int) $res['input_tokens'], (int) $res['output_tokens'], 'success', null, null, $res['latency_ms'] ?? null);

        $emit('done', [
            'assistant_message' => $assistantMsg,
            'sources' => $rag['sources'],
        ]);
        exit;
    }
}
