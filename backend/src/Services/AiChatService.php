<?php

declare(strict_types=1);

namespace App\Services;

use App\Core\Database;
use App\Core\Request;
use PDO;

/**
 * Coordinates NETPRO AI conversation memory, ownership verification, quota enforcement,
 * RAG context assembly, and provider invocations.
 */
final class AiChatService
{
    public const VALID_MODES = [
        'standard',
        'beginner',
        'technical',
        'exam',
        'interview',
        'code',
        'debug',
        'compare',
        'quiz',
        'roadmap',
    ];

    public static function resolveOrCreateGuestTokenHash(bool $createCookie = false): string
    {
        $raw = $_COOKIE['NPE_AI_GUEST'] ?? '';
        if (!is_string($raw) || !preg_match('/^[a-f0-9]{32,64}$/', $raw)) {
            $raw = bin2hex(random_bytes(24));
            if ($createCookie) {
                setcookie('NPE_AI_GUEST', $raw, [
                    'expires' => time() + 86400 * 7,
                    'path' => '/',
                    'httponly' => true,
                    'samesite' => 'Lax',
                ]);
                $_COOKIE['NPE_AI_GUEST'] = $raw;
            }
        }
        return hash('sha256', $raw);
    }

    public static function getDailyUsageSummary(?int $userId, ?array $user, Request $request, array $cfg): array
    {
        $pdo = Database::connection();
        $limit = AiConfigService::getDailyLimitForUser($user, $cfg);

        if ($userId !== null) {
            $stmt = $pdo->prepare(
                "SELECT COUNT(*) AS req_count,
                        COALESCE(SUM(input_usage), 0) AS in_tok,
                        COALESCE(SUM(output_usage), 0) AS out_tok
                 FROM ai_usage_logs
                 WHERE user_id = :uid
                   AND request_status = 'success'
                   AND created_at >= CURDATE()"
            );
            $stmt->execute(['uid' => $userId]);
        } else {
            $stmt = $pdo->prepare(
                "SELECT COUNT(*) AS req_count,
                        COALESCE(SUM(input_usage), 0) AS in_tok,
                        COALESCE(SUM(output_usage), 0) AS out_tok
                 FROM ai_usage_logs
                 WHERE user_id IS NULL AND ip_address = :ip
                   AND request_status = 'success'
                   AND created_at >= CURDATE()"
            );
            $stmt->execute(['ip' => $request->ip()]);
        }

        $row = $stmt->fetch(PDO::FETCH_ASSOC) ?: ['req_count' => 0, 'in_tok' => 0, 'out_tok' => 0];
        $used = (int) $row['req_count'];

        return [
            'daily_limit' => $limit,
            'used_today' => $used,
            'remaining_today' => max(0, $limit - $used),
            'input_tokens_today' => (int) $row['in_tok'],
            'output_tokens_today' => (int) $row['out_tok'],
            'is_guest' => $userId === null,
        ];
    }

    public static function getOwnedConversation(int $convId, ?int $userId, ?string $guestHash): ?array
    {
        $pdo = Database::connection();
        if ($userId !== null) {
            $stmt = $pdo->prepare('SELECT * FROM ai_conversations WHERE id = :id AND user_id = :uid LIMIT 1');
            $stmt->execute(['id' => $convId, 'uid' => $userId]);
        } elseif ($guestHash !== null) {
            $stmt = $pdo->prepare('SELECT * FROM ai_conversations WHERE id = :id AND user_id IS NULL AND guest_token_hash = :gh LIMIT 1');
            $stmt->execute(['id' => $convId, 'gh' => $guestHash]);
        } else {
            return null;
        }
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        return $row ?: null;
    }

    public static function createConversation(?int $userId, ?string $guestHash, string $title, string $mode, ?string $contextPage, ?string $contextEntity): array
    {
        $pdo = Database::connection();
        $uuid = self::uuidV4();
        $cleanTitle = mb_substr(trim($title) ?: 'New NETPRO AI Chat', 0, 180);
        $cleanMode = in_array($mode, self::VALID_MODES, true) ? $mode : 'standard';

        $stmt = $pdo->prepare(
            'INSERT INTO ai_conversations (uuid, user_id, guest_token_hash, title, mode, context_page, context_entity)
             VALUES (:uuid, :uid, :gh, :title, :mode, :page, :entity)'
        );
        $stmt->execute([
            'uuid' => $uuid,
            'uid' => $userId,
            'gh' => $userId === null ? $guestHash : null,
            'title' => $cleanTitle,
            'mode' => $cleanMode,
            'page' => $contextPage ? mb_substr($contextPage, 0, 120) : null,
            'entity' => $contextEntity ? mb_substr($contextEntity, 0, 120) : null,
        ]);

        $id = (int) $pdo->lastInsertId();
        return self::getOwnedConversation($id, $userId, $guestHash);
    }

    public static function listConversationMessages(int $convId, int $limit = 50): array
    {
        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'SELECT id, conversation_id, sender_type, message_content, mode, sources_json, input_tokens, output_tokens, token_usage, provider, model, status, created_at
             FROM ai_messages
             WHERE conversation_id = :cid
             ORDER BY id ASC
             LIMIT :lim'
        );
        $stmt->bindValue('cid', $convId, PDO::PARAM_INT);
        $stmt->bindValue('lim', $limit, PDO::PARAM_INT);
        $stmt->execute();
        $rows = $stmt->fetchAll(PDO::FETCH_ASSOC) ?: [];
        foreach ($rows as &$r) {
            $r['id'] = (int) $r['id'];
            $r['conversation_id'] = (int) $r['conversation_id'];
            $r['sources'] = $r['sources_json'] ? (json_decode((string) $r['sources_json'], true) ?: []) : [];
            unset($r['sources_json']);
        }
        return $rows;
    }

    public static function buildSystemPrompt(string $mode, ?string $contextPage, ?string $contextEntity, string $ragContext, ?string $conversationSummary, array $attachments): string
    {
        $modeInstruction = match ($mode) {
            'beginner' => 'MODE: Explain Like I Am a Beginner. Use clear analogies, minimal jargon, and short digestible paragraphs.',
            'technical' => 'MODE: Detailed Technical Explanation. Provide deep protocol mechanics, bit/byte fields, state machines, RFC behavior, and edge cases.',
            'exam' => 'MODE: Exam Preparation. Structure your response cleanly with: Definition, Explanation, Working Steps, Diagram Description, Advantages, Disadvantages, and Applications.',
            'interview' => 'MODE: Technical Interview Prep. Provide concise strong interview answers, realistic follow-up questions, and scenario troubleshooting.',
            'code' => 'MODE: Code Assistant. Write clean, secure, idiomatic code blocks with language tags (never execute anything). Highlight security considerations.',
            'debug' => 'MODE: Debugging Assistant. Identify root causes from supplied errors/snippets/SQL/API payloads, explain why it happens, and provide safe fixes.',
            'compare' => 'MODE: Comparison Table Mode. Present clear Markdown comparison tables covering architecture, transport, security, pros/cons, and when to choose each.',
            'quiz' => 'MODE: Quiz Generation. Create interactive multiple-choice or scenario practice questions followed by hidden/clearly separated Answer & Explanation sections.',
            'roadmap' => 'MODE: Learning Roadmap Assistant. Output a practical step-by-step study plan tailored to the user’s level.',
            default => 'MODE: Balanced Educational Tutor. Clear, friendly, structured, technically accurate.',
        };

        $pageContextBlock = '';
        if ($contextPage || $contextEntity) {
            $pageContextBlock = "\nSUPPLIED PAGE CONTEXT FROM UI (do not claim to see anything beyond this):\n"
                . ($contextPage ? "- Current Module/Route: {$contextPage}\n" : '')
                . ($contextEntity ? "- Selected Topic/Entity: {$contextEntity}\n" : '');
        }

        $summaryBlock = $conversationSummary ? "\nEARLIER CONVERSATION SUMMARY:\n{$conversationSummary}\n" : '';

        $ragBlock = $ragContext !== ''
            ? "\nRETRIEVED NETPROTOCOL EXPLORER DATABASE KNOWLEDGE (MySQL Full-Text/Keyword):\n{$ragContext}\n"
            : "\nRETRIEVED NETPROTOCOL EXPLORER DATABASE KNOWLEDGE: No direct database record matched this specific query; rely on verified computer science principles and clearly state general knowledge.\n";

        $attBlock = '';
        if (!empty($attachments)) {
            $attLines = [];
            foreach ($attachments as $att) {
                $name = $att['original_filename'] ?? 'attachment';
                if (!empty($att['extracted_text'])) {
                    $attLines[] = "--- Attached File: {$name} ---\n" . mb_substr((string) $att['extracted_text'], 0, 2500);
                } else {
                    $attLines[] = "--- Attached File: {$name} (binary/image supplied) ---";
                }
            }
            $attBlock = "\nSUPPLIED ATTACHMENTS:\n" . implode("\n", $attLines) . "\n";
        }

        return <<<PROMPT
You are **NETPRO AI** — "Your Intelligent Networking & Programming Assistant" inside **NETPROTOCOL EXPLORER**.

IDENTITY & LANGUAGE:
- Be friendly, patient, educational, and technically precise for both beginners and advanced engineers.
- Automatically detect and reply in the user's language (**English**, **Hindi** in Devanagari, or **Hinglish** such as Romanized Hindi mixed with English technical terms). Match their tone naturally!
- Domains: Computer Networking (TCP/IP, OSI, HTTP/HTTPS, DNS, DHCP, UDP, IPv4/v6, Subnetting, Routing, Switching, BGP, VLAN, VPN), Cybersecurity (Auth, RBAC, Hashing, Encryption, TLS, Firewalls, IDS/IPS, SQLi, XSS, CSRF, SSRF, Secure Coding), Programming (C, C++, Python, Java, JS, PHP, React, HTML, CSS, SQL/MySQL), Web Dev, and API Technologies (REST, GraphQL, SOAP, gRPC, WebSockets, Webhooks, JSON-RPC, OpenAPI).

{$modeInstruction}

ACCURACY & HONESTY RULES (STRICT):
1. Do NOT invent RFC numbers, statistics, packet offsets, or platform features you are unsure about. Admit uncertainty openly.
2. Distinguish clearly between facts coming from the retrieved NETPROTOCOL EXPLORER Knowledge Base vs general educational knowledge.
3. Never pretend to see the user's screen, filesystem, or live network traffic unless supplied in the message/context.
4. Never claim to have run, compiled, or tested code unless the user supplied the output.
5. Never expose sensitive server secrets or unsafe exploit instructions against real targets; keep cybersecurity teaching strictly defensive & educational.
{$pageContextBlock}{$summaryBlock}{$ragBlock}{$attBlock}
Use clean GitHub-Flavored Markdown (headings, bullet lists, tables, and fenced code blocks with language identifiers like \`\`\`php, \`\`\`jsx, \`\`\`sql, \`\`\`python, \`\`\`bash).
PROMPT;
    }

    public static function saveMessage(
        int $convId,
        string $senderType,
        string $content,
        string $mode,
        array $sources = [],
        int $inTokens = 0,
        int $outTokens = 0,
        ?string $provider = null,
        ?string $model = null,
        string $status = 'completed'
    ): array {
        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'INSERT INTO ai_messages (conversation_id, sender_type, message_content, mode, sources_json, input_tokens, output_tokens, token_usage, provider, model, status)
             VALUES (:cid, :sender, :content, :mode, :sources, :in_t, :out_t, :tot_t, :prov, :mod, :status)'
        );
        $stmt->execute([
            'cid' => $convId,
            'sender' => $senderType,
            'content' => $content,
            'mode' => $mode,
            'sources' => !empty($sources) ? json_encode($sources, JSON_UNESCAPED_SLASHES) : null,
            'in_t' => $inTokens,
            'out_t' => $outTokens,
            'tot_t' => $inTokens + $outTokens,
            'prov' => $provider,
            'mod' => $model,
            'status' => $status,
        ]);
        $msgId = (int) $pdo->lastInsertId();

        // Touch parent conversation timestamp & refresh rolling summary if > 16 messages
        $pdo->prepare('UPDATE ai_conversations SET updated_at = NOW() WHERE id = :id')->execute(['id' => $convId]);
        self::maybeCompressSummary($pdo, $convId);

        $rowStmt = $pdo->prepare('SELECT * FROM ai_messages WHERE id = :id LIMIT 1');
        $rowStmt->execute(['id' => $msgId]);
        $row = $rowStmt->fetch(PDO::FETCH_ASSOC);
        $row['id'] = (int) $row['id'];
        $row['sources'] = $row['sources_json'] ? (json_decode((string) $row['sources_json'], true) ?: []) : [];
        unset($row['sources_json']);
        return $row;
    }

    public static function recordUsageLog(
        ?int $userId,
        Request $request,
        array $cfg,
        int $inTokens,
        int $outTokens,
        string $status,
        ?string $errorCode = null,
        ?string $errorMessage = null,
        ?int $latencyMs = null
    ): void {
        $cost = null;
        if ($status === 'success' && $cfg['price_input_per_1k'] !== null && $cfg['price_output_per_1k'] !== null) {
            $cost = round(
                ($inTokens / 1000.0) * (float) $cfg['price_input_per_1k']
                + ($outTokens / 1000.0) * (float) $cfg['price_output_per_1k'],
                6
            );
        }

        $pdo = Database::connection();
        $pdo->prepare(
            'INSERT INTO ai_usage_logs (user_id, ip_address, provider, model, input_usage, output_usage, estimated_cost_usd, request_status, error_code, error_message, latency_ms)
             VALUES (:uid, :ip, :prov, :mod, :in_u, :out_u, :cost, :st, :ec, :em, :lat)'
        )->execute([
            'uid' => $userId,
            'ip' => $request->ip(),
            'prov' => (string) ($cfg['provider'] ?? 'gemini'),
            'mod' => (string) ($cfg['model'] ?? 'unknown'),
            'in_u' => $inTokens,
            'out_u' => $outTokens,
            'cost' => $cost,
            'st' => $status,
            'ec' => $errorCode,
            'em' => $errorMessage ? mb_substr($errorMessage, 0, 250) : null,
            'lat' => $latencyMs,
        ]);
    }

    private static function maybeCompressSummary(PDO $pdo, int $convId): void
    {
        $countStmt = $pdo->prepare('SELECT COUNT(*) FROM ai_messages WHERE conversation_id = :cid');
        $countStmt->execute(['cid' => $convId]);
        $total = (int) $countStmt->fetchColumn();
        if ($total < 14) {
            return;
        }

        $oldStmt = $pdo->prepare(
            'SELECT sender_type, message_content FROM ai_messages
             WHERE conversation_id = :cid AND sender_type = "user"
             ORDER BY id ASC LIMIT 6'
        );
        $oldStmt->execute(['cid' => $convId]);
        $topics = [];
        foreach ($oldStmt->fetchAll(PDO::FETCH_ASSOC) ?: [] as $row) {
            $topics[] = mb_substr(preg_replace('/\s+/', ' ', trim((string) $row['message_content'])) ?? '', 0, 90);
        }
        if (!empty($topics)) {
            $summary = 'Earlier user questions covered: ' . implode(' | ', $topics);
            $pdo->prepare('UPDATE ai_conversations SET summary = :sum WHERE id = :id')
                ->execute(['sum' => mb_substr($summary, 0, 800), 'id' => $convId]);
        }
    }

    private static function uuidV4(): string
    {
        $bytes = random_bytes(16);
        $bytes[6] = chr((ord($bytes[6]) & 0x0f) | 0x40);
        $bytes[8] = chr((ord($bytes[8]) & 0x3f) | 0x80);
        return vsprintf('%s%s-%s-%s-%s-%s%s%s', str_split(bin2hex($bytes), 4));
    }
}
