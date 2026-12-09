<?php

declare(strict_types=1);

namespace App\Services;

use App\Core\Database;
use PDO;

/**
 * MySQL-backed Keyword & Full-Text RAG retriever over NETPROTOCOL EXPLORER educational records.
 * Transparently reports retrieval mechanism ('mysql_fulltext_keyword') and retrieved source citations.
 */
final class AiKnowledgeService
{
    public static function retrieveContext(string $question, ?string $contextPage = null, ?string $contextEntity = null): array
    {
        $pdo = Database::connection();
        $sources = [];
        $snippets = [];
        $seen = [];

        $addSnippet = static function (string $key, string $type, string $title, string $reference, string $body) use (&$sources, &$snippets, &$seen): void {
            if (isset($seen[$key]) || count($snippets) >= 6) {
                return;
            }
            $seen[$key] = true;
            $sources[] = [
                'type' => $type,
                'title' => $title,
                'reference' => $reference,
                'retrieval_method' => 'mysql_fulltext_keyword',
            ];
            $snippets[] = "[SOURCE: {$title} | REF: {$reference}]\n" . mb_substr(trim($body), 0, 950);
        };

        // 1. Prioritize explicit page/entity context (e.g., /protocols/tcp or active Simulator)
        $entity = strtolower(trim((string) $contextEntity));
        $page = strtolower(trim((string) $contextPage));

        if ($entity !== '' && (str_contains($page, 'protocol') || preg_match('/^[a-z0-9-]+$/', $entity))) {
            $stmt = $pdo->prepare(
                'SELECT p.id, p.name, p.slug, p.acronym, p.osi_layer, p.default_port, p.transport_protocol, p.summary,
                        d.overview, d.how_it_works, d.security_notes
                 FROM protocols p
                 LEFT JOIN protocol_details d ON d.protocol_id = p.id
                 WHERE p.slug = :slug OR LOWER(p.name) = :name
                 LIMIT 1'
            );
            $stmt->execute(['slug' => $entity, 'name' => $entity]);
            if ($row = $stmt->fetch(PDO::FETCH_ASSOC)) {
                $body = "{$row['name']} ({$row['acronym']}) — OSI: {$row['osi_layer']}, Port: " . ($row['default_port'] ?: 'N/A') . ", Transport: " . ($row['transport_protocol'] ?: 'N/A') . ".\n"
                    . "Summary: {$row['summary']}\n"
                    . (!empty($row['overview']) ? "Overview: {$row['overview']}\n" : '')
                    . (!empty($row['how_it_works']) ? "How it works: {$row['how_it_works']}\n" : '')
                    . (!empty($row['security_notes']) ? "Security: {$row['security_notes']}" : '');
                $addSnippet("proto:{$row['slug']}", 'protocol', "{$row['name']} Protocol", "/protocols/{$row['slug']}", $body);
            }
        }

        // Map active page context to matching guide in ai_knowledge_documents
        $pageSlugMap = [
            'topology' => 'npe-topology-simulator-guide',
            'simulators/protocols' => 'npe-protocol-simulators-guide',
            'packet-inspector' => 'npe-packet-inspector-guide',
            'web-dev-lab' => 'npe-web-dev-api-playground',
            'api-playground' => 'npe-web-dev-api-playground',
            'tools' => 'npe-subnetting-cidr-cheatsheet',
        ];
        foreach ($pageSlugMap as $needle => $docSlug) {
            if ($page !== '' && str_contains($page, $needle)) {
                $docStmt = $pdo->prepare('SELECT slug, title, source_reference, content FROM ai_knowledge_documents WHERE slug = :slug AND is_active = 1 LIMIT 1');
                $docStmt->execute(['slug' => $docSlug]);
                if ($doc = $docStmt->fetch(PDO::FETCH_ASSOC)) {
                    $addSnippet("kb:{$doc['slug']}", 'platform_guide', $doc['title'], (string) ($doc['source_reference'] ?: $doc['slug']), $doc['content']);
                }
            }
        }

        // 2. Keyword extraction (keep short tokens like IP, C, DNS, TCP via LIKE alongside MySQL FULLTEXT)
        $cleanQ = trim(preg_replace('/[^\p{L}\p{N}\s\+\#\-\.]/u', ' ', mb_strtolower($question)) ?? '');
        $tokens = array_values(array_filter(
            preg_split('/\s+/', $cleanQ) ?: [],
            static fn (string $t): bool => mb_strlen($t) >= 2 && !in_array($t, [
                'is', 'the', 'what', 'how', 'why', 'can', 'you', 'me', 'my', 'for', 'in', 'to', 'of', 'and', 'or', 'explain',
                'kya', 'hai', 'aur', 'kaise', 'samjhao', 'batao', 'please', 'with', 'are', 'that', 'this', 'from', 'about',
            ], true)
        ));

        if ($cleanQ !== '') {
            // 2a. Full-Text + LIKE search on ai_knowledge_documents
            try {
                $kbStmt = $pdo->prepare(
                    'SELECT slug, title, category, source_reference, content,
                            MATCH(title, category, tags, content) AGAINST(:q1 IN NATURAL LANGUAGE MODE) AS rel
                     FROM ai_knowledge_documents
                     WHERE is_active = 1
                       AND MATCH(title, category, tags, content) AGAINST(:q2 IN NATURAL LANGUAGE MODE)
                     ORDER BY rel DESC
                     LIMIT 3'
                );
                $kbStmt->execute(['q1' => $cleanQ, 'q2' => $cleanQ]);
                foreach ($kbStmt->fetchAll(PDO::FETCH_ASSOC) ?: [] as $doc) {
                    $addSnippet("kb:{$doc['slug']}", 'knowledge_doc', $doc['title'], (string) ($doc['source_reference'] ?: $doc['category']), $doc['content']);
                }
            } catch (\Throwable) {
                // Skip if index unavailable
            }

            // 2b. Full-Text + Direct keyword match on Protocols
            try {
                $pStmt = $pdo->prepare(
                    'SELECT p.name, p.slug, p.acronym, p.osi_layer, p.default_port, p.summary,
                            d.how_it_works, d.security_notes,
                            MATCH(p.name, p.acronym, p.summary) AGAINST(:q1 IN NATURAL LANGUAGE MODE) AS rel
                     FROM protocols p
                     LEFT JOIN protocol_details d ON d.protocol_id = p.id
                     WHERE p.is_published = 1
                       AND MATCH(p.name, p.acronym, p.summary) AGAINST(:q2 IN NATURAL LANGUAGE MODE)
                     ORDER BY rel DESC
                     LIMIT 3'
                );
                $pStmt->execute(['q1' => $cleanQ, 'q2' => $cleanQ]);
                foreach ($pStmt->fetchAll(PDO::FETCH_ASSOC) ?: [] as $row) {
                    $body = "{$row['name']} ({$row['acronym']}) | OSI: {$row['osi_layer']} | Port: " . ($row['default_port'] ?: 'N/A') . "\n"
                        . "{$row['summary']}\n"
                        . (!empty($row['how_it_works']) ? "Mechanism: {$row['how_it_works']}\n" : '')
                        . (!empty($row['security_notes']) ? "Security: {$row['security_notes']}" : '');
                    $addSnippet("proto:{$row['slug']}", 'protocol', "{$row['name']} Protocol", "/protocols/{$row['slug']}", $body);
                }
            } catch (\Throwable) {
            }

            // Short-token protocol exact fallback (handles 2-3 char protocols like IP, TCP, UDP, DNS, SSH, SMB)
            foreach (array_slice($tokens, 0, 5) as $tok) {
                if (count($snippets) >= 6) {
                    break;
                }
                $shortStmt = $pdo->prepare(
                    'SELECT p.name, p.slug, p.acronym, p.osi_layer, p.default_port, p.summary, d.how_it_works
                     FROM protocols p
                     LEFT JOIN protocol_details d ON d.protocol_id = p.id
                     WHERE p.is_published = 1 AND (LOWER(p.slug) = :t1 OR LOWER(p.name) = :t2 OR LOWER(p.acronym) = :t3)
                     LIMIT 1'
                );
                $shortStmt->execute(['t1' => $tok, 't2' => $tok, 't3' => $tok]);
                if ($row = $shortStmt->fetch(PDO::FETCH_ASSOC)) {
                    $body = "{$row['name']} ({$row['acronym']}) | OSI: {$row['osi_layer']} | Port: " . ($row['default_port'] ?: 'N/A') . "\n"
                        . "{$row['summary']}\n" . ($row['how_it_works'] ?? '');
                    $addSnippet("proto:{$row['slug']}", 'protocol', "{$row['name']} Protocol", "/protocols/{$row['slug']}", $body);
                }
            }

            // 2c. Full-Text search on Programming Languages & API Technologies
            try {
                $lStmt = $pdo->prepare(
                    'SELECT name, slug, paradigm, networking_strength, description,
                            MATCH(name, networking_strength, description) AGAINST(:q1 IN NATURAL LANGUAGE MODE) AS rel
                     FROM programming_languages
                     WHERE is_published = 1
                       AND MATCH(name, networking_strength, description) AGAINST(:q2 IN NATURAL LANGUAGE MODE)
                     ORDER BY rel DESC
                     LIMIT 2'
                );
                $lStmt->execute(['q1' => $cleanQ, 'q2' => $cleanQ]);
                foreach ($lStmt->fetchAll(PDO::FETCH_ASSOC) ?: [] as $row) {
                    $addSnippet("lang:{$row['slug']}", 'language', "{$row['name']} Programming", "/languages#{$row['slug']}", "{$row['name']} ({$row['paradigm']}): {$row['networking_strength']}. {$row['description']}");
                }
            } catch (\Throwable) {
            }

            try {
                $aStmt = $pdo->prepare(
                    'SELECT name, slug, architecture_style, transport_layer, summary, use_cases,
                            MATCH(name, architecture_style, summary) AGAINST(:q1 IN NATURAL LANGUAGE MODE) AS rel
                     FROM api_technologies
                     WHERE is_published = 1
                       AND MATCH(name, architecture_style, summary) AGAINST(:q2 IN NATURAL LANGUAGE MODE)
                     ORDER BY rel DESC
                     LIMIT 2'
                );
                $aStmt->execute(['q1' => $cleanQ, 'q2' => $cleanQ]);
                foreach ($aStmt->fetchAll(PDO::FETCH_ASSOC) ?: [] as $row) {
                    $addSnippet("api:{$row['slug']}", 'api_technology', "{$row['name']} API", "/technologies#{$row['slug']}", "{$row['name']} ({$row['architecture_style']} over {$row['transport_layer']}): {$row['summary']} {$row['use_cases']}");
                }
            } catch (\Throwable) {
            }
        }

        return [
            'retrieval_method' => 'mysql_fulltext_keyword',
            'sources' => $sources,
            'context_text' => implode("\n\n", $snippets),
        ];
    }
}
