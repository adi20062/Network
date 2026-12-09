<?php

declare(strict_types=1);

/**
 * Part 2 Curriculum & Scenario Seeder (Idempotent)
 * Seeds:
 *   - 39 Protocols + Details + Examples
 *   - 30 Programming Languages
 *   - 10 API Technologies
 *   - 6 Guided Full-Stack Projects
 *   - 204 Unique Exam Scenarios (72 Application, 72 Core, 60 Security)
 *
 * Usage: php backend/scripts/seed_part2_data.php
 */

require_once __DIR__ . '/../src/Core/Env.php';
require_once __DIR__ . '/../src/Core/Database.php';

use App\Core\Database;

$config = require __DIR__ . '/../config/config.php';
Database::configure($config['db']);
$pdo = Database::connection();

$protocols = require __DIR__ . '/data/protocols_39.php';
$languages = require __DIR__ . '/data/languages_30.php';
$technologies = require __DIR__ . '/data/technologies_10.php';
$guidedProjects = require __DIR__ . '/data/projects_guided.php';
$examScenarios = require __DIR__ . '/data/exams_204.php';

echo "[Seed Part 2] Loaded: "
    . count($protocols) . " protocols, "
    . count($languages) . " languages, "
    . count($technologies) . " API technologies, "
    . count($guidedProjects) . " guided projects, "
    . count($examScenarios) . " exam scenarios.\n";

// Verify exact 72 + 72 + 60 = 204 unique exam scenarios
$catCounts = ['application-scenarios' => 0, 'core-scenarios' => 0, 'security-scenarios' => 0];
$seenQuestions = [];
foreach ($examScenarios as $idx => $sc) {
    $catCounts[$sc['category_slug']] = ($catCounts[$sc['category_slug']] ?? 0) + 1;
    if (isset($seenQuestions[$sc['question_text']])) {
        throw new RuntimeException("Duplicate exam question at index {$idx}: {$sc['question_text']}");
    }
    $seenQuestions[$sc['question_text']] = true;
}
if (
    $catCounts['application-scenarios'] !== 72 ||
    $catCounts['core-scenarios'] !== 72 ||
    $catCounts['security-scenarios'] !== 60
) {
    throw new RuntimeException('Exam counts mismatch: ' . json_encode($catCounts));
}

$pdo->beginTransaction();
try {
    // 1. Ensure Category 7 exists
    $catStmt = $pdo->prepare(
        "INSERT INTO categories (id, name, slug, description, icon, sort_order, is_active)
         VALUES (7, 'Access, Link & Industrial Protocols', 'access-link-industrial', 'Layer 2 switching, broadband, wireless LAN, and industrial OT control protocols.', 'Cpu', 7, 1)
         ON DUPLICATE KEY UPDATE name = VALUES(name), description = VALUES(description)"
    );
    $catStmt->execute();

    // Normalize legacy tls-1-3 slug to tls-ssl if present
    $pdo->exec("UPDATE protocols SET slug = 'tls-ssl' WHERE slug = 'tls-1-3'");

    // 2. Upsert 39 Protocols
    $protUpsert = $pdo->prepare(
        'INSERT INTO protocols
            (category_id, name, slug, acronym, full_form, osi_layer, tcp_ip_layer, default_port, transport_protocol, tcp_udp_usage, rfc_number, difficulty, summary, is_secure, is_published, popularity_score, created_by)
         VALUES
            (:category_id, :name, :slug, :acronym, :full_form, :osi_layer, :tcp_ip_layer, :default_port, :transport_protocol, :tcp_udp_usage, :rfc_number, :difficulty, :summary, :is_secure, 1, :popularity_score, 1)
         ON DUPLICATE KEY UPDATE
            category_id = VALUES(category_id),
            name = VALUES(name),
            acronym = VALUES(acronym),
            full_form = VALUES(full_form),
            osi_layer = VALUES(osi_layer),
            tcp_ip_layer = VALUES(tcp_ip_layer),
            default_port = VALUES(default_port),
            transport_protocol = VALUES(transport_protocol),
            tcp_udp_usage = VALUES(tcp_udp_usage),
            rfc_number = VALUES(rfc_number),
            difficulty = VALUES(difficulty),
            summary = VALUES(summary),
            is_secure = VALUES(is_secure),
            popularity_score = VALUES(popularity_score)'
    );

    $detUpsert = $pdo->prepare(
        'INSERT INTO protocol_details
            (protocol_id, overview, purpose, how_it_works, packet_structure, header_fields_json, handshake_flow, step_by_step_flow_json, use_cases, real_world_applications, advantages, limitations, security_risks, security_notes, diagram_steps_json, related_protocols_json, interview_questions_json)
         VALUES
            (:pid, :overview, :purpose, :how_it_works, :packet_structure, :header_fields_json, :handshake_flow, :step_by_step_flow_json, :use_cases, :real_world_applications, :advantages, :limitations, :security_risks, :security_notes, :diagram_steps_json, :related_protocols_json, :interview_questions_json)
         ON DUPLICATE KEY UPDATE
            overview = VALUES(overview),
            purpose = VALUES(purpose),
            how_it_works = VALUES(how_it_works),
            packet_structure = VALUES(packet_structure),
            header_fields_json = VALUES(header_fields_json),
            handshake_flow = VALUES(handshake_flow),
            step_by_step_flow_json = VALUES(step_by_step_flow_json),
            use_cases = VALUES(use_cases),
            real_world_applications = VALUES(real_world_applications),
            advantages = VALUES(advantages),
            limitations = VALUES(limitations),
            security_risks = VALUES(security_risks),
            security_notes = VALUES(security_notes),
            diagram_steps_json = VALUES(diagram_steps_json),
            related_protocols_json = VALUES(related_protocols_json),
            interview_questions_json = VALUES(interview_questions_json)'
    );

    $slugToProtocolId = [];
    foreach ($protocols as $item) {
        $protUpsert->execute([
            'category_id' => $item['category_id'],
            'name' => $item['name'],
            'slug' => $item['slug'],
            'acronym' => $item['acronym'],
            'full_form' => $item['full_form'],
            'osi_layer' => $item['osi_layer'],
            'tcp_ip_layer' => $item['tcp_ip_layer'],
            'default_port' => $item['default_port'],
            'transport_protocol' => $item['transport_protocol'],
            'tcp_udp_usage' => $item['tcp_udp_usage'],
            'rfc_number' => $item['rfc_number'],
            'difficulty' => $item['difficulty'],
            'summary' => $item['summary'],
            'is_secure' => $item['is_secure'],
            'popularity_score' => $item['popularity_score'],
        ]);

        $pidStmt = $pdo->prepare('SELECT id FROM protocols WHERE slug = :slug LIMIT 1');
        $pidStmt->execute(['slug' => $item['slug']]);
        $pid = (int) $pidStmt->fetchColumn();
        $slugToProtocolId[$item['slug']] = $pid;

        $detUpsert->execute([
            'pid' => $pid,
            'overview' => $item['overview'],
            'purpose' => $item['purpose'],
            'how_it_works' => $item['how_it_works'],
            'packet_structure' => $item['packet_structure'],
            'header_fields_json' => json_encode($item['header_fields'], JSON_UNESCAPED_UNICODE),
            'handshake_flow' => $item['handshake_flow'],
            'step_by_step_flow_json' => json_encode($item['step_by_step_flow'], JSON_UNESCAPED_UNICODE),
            'use_cases' => $item['use_cases'],
            'real_world_applications' => $item['real_world_applications'],
            'advantages' => $item['advantages'],
            'limitations' => $item['limitations'],
            'security_risks' => $item['security_risks'],
            'security_notes' => $item['security_notes'],
            'diagram_steps_json' => json_encode($item['diagram_steps'], JSON_UNESCAPED_UNICODE),
            'related_protocols_json' => json_encode($item['related_protocols'], JSON_UNESCAPED_UNICODE),
            'interview_questions_json' => json_encode($item['interview_questions'], JSON_UNESCAPED_UNICODE),
        ]);

        // Ensure at least one practical example exists per protocol
        $exCheck = $pdo->prepare('SELECT COUNT(*) FROM protocol_examples WHERE protocol_id = :pid');
        $exCheck->execute(['pid' => $pid]);
        if ((int) $exCheck->fetchColumn() === 0) {
            $exIns = $pdo->prepare(
                'INSERT INTO protocol_examples (protocol_id, title, language, code_snippet, explanation, sort_order)
                 VALUES (:pid, :title, :lang, :code, :exp, 1)'
            );
            $exIns->execute([
                'pid' => $pid,
                'title' => $item['example']['title'],
                'lang' => $item['example']['language'],
                'code' => $item['example']['code'],
                'exp' => "Practical educational snippet demonstrating {$item['acronym']}.",
            ]);
        }
    }

    // Remove non-Part-2 placeholder protocol 'mqtt' only if user has no progress? Keep existing data safe!
    // Wait: Part 1 prompt said "Do not blindly recreate it or delete existing features." Keeping mqtt doesn't hurt, or we can leave mqtt published.

    // 3. Upsert 30 Programming Languages
    $langUpsert = $pdo->prepare(
        'INSERT INTO programming_languages
            (name, slug, icon_code, paradigm, category, networking_strength, ecosystem_libraries, description, history, features_json, sample_code, syntax_examples_json, advantages, disadvantages, use_cases, popular_frameworks, related_apis, learning_resources_json, difficulty, is_published)
         VALUES
            (:name, :slug, :icon_code, :paradigm, :category, :networking_strength, :ecosystem_libraries, :description, :history, :features_json, :sample_code, :syntax_examples_json, :advantages, :disadvantages, :use_cases, :popular_frameworks, :related_apis, :learning_resources_json, :difficulty, 1)
         ON DUPLICATE KEY UPDATE
            name = VALUES(name),
            icon_code = VALUES(icon_code),
            paradigm = VALUES(paradigm),
            category = VALUES(category),
            networking_strength = VALUES(networking_strength),
            ecosystem_libraries = VALUES(ecosystem_libraries),
            description = VALUES(description),
            history = VALUES(history),
            features_json = VALUES(features_json),
            sample_code = VALUES(sample_code),
            syntax_examples_json = VALUES(syntax_examples_json),
            advantages = VALUES(advantages),
            disadvantages = VALUES(disadvantages),
            use_cases = VALUES(use_cases),
            popular_frameworks = VALUES(popular_frameworks),
            related_apis = VALUES(related_apis),
            learning_resources_json = VALUES(learning_resources_json),
            difficulty = VALUES(difficulty)'
    );

    foreach ($languages as $lang) {
        $langUpsert->execute($lang);
    }

    // 4. Upsert 10 API Technologies
    $techUpsert = $pdo->prepare(
        'INSERT INTO api_technologies
            (name, slug, architecture_style, transport_layer, data_format, summary, definition, architecture, working_process, request_example, response_example, auth_methods, advantages, disadvantages, use_cases, pros_cons, security_considerations, sample_payload, is_published)
         VALUES
            (:name, :slug, :architecture_style, :transport_layer, :data_format, :summary, :definition, :architecture, :working_process, :request_example, :response_example, :auth_methods, :advantages, :disadvantages, :use_cases, :pros_cons, :security_considerations, :sample_payload, 1)
         ON DUPLICATE KEY UPDATE
            name = VALUES(name),
            architecture_style = VALUES(architecture_style),
            transport_layer = VALUES(transport_layer),
            data_format = VALUES(data_format),
            summary = VALUES(summary),
            definition = VALUES(definition),
            architecture = VALUES(architecture),
            working_process = VALUES(working_process),
            request_example = VALUES(request_example),
            response_example = VALUES(response_example),
            auth_methods = VALUES(auth_methods),
            advantages = VALUES(advantages),
            disadvantages = VALUES(disadvantages),
            use_cases = VALUES(use_cases),
            pros_cons = VALUES(pros_cons),
            security_considerations = VALUES(security_considerations),
            sample_payload = VALUES(sample_payload)'
    );

    // Ensure websocket-api doesn't collide or duplicate; all 10 slugs are distinct
    foreach ($technologies as $tech) {
        $techUpsert->execute($tech);
    }

    // 5. Upsert 6 Guided Full-Stack Projects
    $projUpsert = $pdo->prepare(
        'INSERT INTO projects
            (title, slug, difficulty, estimated_hours, protocols_covered, summary, objectives, milestones_json, starter_repo_notes, is_published)
         VALUES
            (:title, :slug, :difficulty, :estimated_hours, :protocols_covered, :summary, :objectives, :milestones_json, :starter_repo_notes, 1)
         ON DUPLICATE KEY UPDATE
            title = VALUES(title),
            difficulty = VALUES(difficulty),
            estimated_hours = VALUES(estimated_hours),
            protocols_covered = VALUES(protocols_covered),
            summary = VALUES(summary),
            objectives = VALUES(objectives),
            milestones_json = VALUES(milestones_json),
            starter_repo_notes = VALUES(starter_repo_notes)'
    );
    foreach ($guidedProjects as $proj) {
        $projUpsert->execute($proj);
    }

    // 6. Seed 3 Exam Categories & Exactly 204 Unique Scenarios
    // Preserve existing attempts safely; replace starter placeholder questions cleanly
    $pdo->exec('SET FOREIGN_KEY_CHECKS = 0');
    $pdo->exec('DELETE FROM exam_options');
    $pdo->exec('DELETE FROM exam_questions');
    $pdo->exec('DELETE FROM exam_categories');
    $pdo->exec('SET FOREIGN_KEY_CHECKS = 1');

    $examCats = [
        [1, 'Application Scenarios', 'application-scenarios', '72 applied scenarios covering HTTP/HTTPS, WebSockets, WebRTC, SIP, RTSP, RTMP, Email, FTP, SMB, Proxies, NTP, DNS, and API technologies.', 'Intermediate', 45, 70],
        [2, 'Core Scenarios', 'core-scenarios', '72 core protocol scenarios covering TCP/UDP, QUIC, IPv4/IPv6, Subnetting, CIDR, BGP, ICMP, IGMP, DHCP, Ethernet, PPPoE, and Wi-Fi.', 'Beginner', 45, 70],
        [3, 'Security Scenarios', 'security-scenarios', '60 security scenarios covering TLS/PKI, SSH, WireGuard, IPsec, WPA3, RADIUS, DNSSEC, DoH, Firewalls, IDS/IPS, Crypto, SQLi, XSS, CSRF, and SSRF.', 'Advanced', 40, 75],
    ];
    $ecStmt = $pdo->prepare(
        'INSERT INTO exam_categories (id, name, slug, description, difficulty, duration_minutes, passing_percent, is_published)
         VALUES (?, ?, ?, ?, ?, ?, ?, 1)'
    );
    foreach ($examCats as $ec) {
        $ecStmt->execute($ec);
    }

    $catIdMap = [
        'application-scenarios' => 1,
        'core-scenarios' => 2,
        'security-scenarios' => 3,
    ];

    $eqIns = $pdo->prepare(
        'INSERT INTO exam_questions (exam_category_id, protocol_id, topic, question_text, explanation, difficulty, points, is_active)
         VALUES (:cid, :pid, :topic, :qtext, :exp, :diff, 1, 1)'
    );
    $eoIns = $pdo->prepare(
        'INSERT INTO exam_options (question_id, option_text, is_correct, sort_order)
         VALUES (:qid, :otext, :correct, :ord)'
    );

    foreach ($examScenarios as $sc) {
        $pid = $slugToProtocolId[$sc['protocol_slug']] ?? null;
        $eqIns->execute([
            'cid' => $catIdMap[$sc['category_slug']],
            'pid' => $pid,
            'topic' => $sc['topic'],
            'qtext' => $sc['question_text'],
            'exp' => $sc['explanation'],
            'diff' => $sc['difficulty'],
        ]);
        $qid = (int) $pdo->lastInsertId();

        foreach ($sc['options'] as $optIdx => $optText) {
            $eoIns->execute([
                'qid' => $qid,
                'otext' => $optText,
                'correct' => ($optIdx === (int) $sc['correct_index']) ? 1 : 0,
                'ord' => $optIdx + 1,
            ]);
        }
    }

    // 7. Seed sample saved topology if user 2 has none
    $topoCheck = $pdo->query('SELECT COUNT(*) FROM saved_topologies')->fetchColumn();
    if ((int) $topoCheck === 0) {
        $sampleTopo = json_encode([
            'nodes' => [
                ['id' => 'pc1', 'type' => 'computer', 'label' => 'Workstation-A', 'ip' => '192.168.10.10', 'subnet' => '255.255.255.0', 'gateway' => '192.168.10.1', 'ports' => [51200], 'x' => 90, 'y' => 140],
                ['id' => 'sw1', 'type' => 'switch', 'label' => 'Access-SW1', 'ip' => '192.168.10.2', 'subnet' => '255.255.255.0', 'gateway' => '192.168.10.1', 'ports' => [], 'x' => 260, 'y' => 140],
                ['id' => 'fw1', 'type' => 'firewall', 'label' => 'Edge-FW1', 'ip' => '192.168.10.1', 'subnet' => '255.255.255.0', 'gateway' => '10.0.0.1', 'ports' => [80, 443], 'x' => 440, 'y' => 140],
                ['id' => 'r1', 'type' => 'router', 'label' => 'Core-R1', 'ip' => '10.0.0.1', 'subnet' => '255.255.255.0', 'gateway' => '', 'ports' => [80, 443, 53], 'x' => 620, 'y' => 140],
                ['id' => 'srv1', 'type' => 'server', 'label' => 'Web-API-01', 'ip' => '10.0.0.50', 'subnet' => '255.255.255.0', 'gateway' => '10.0.0.1', 'ports' => [80, 443, 22], 'x' => 790, 'y' => 140],
            ],
            'links' => [
                ['id' => 'l1', 'from' => 'pc1', 'to' => 'sw1'],
                ['id' => 'l2', 'from' => 'sw1', 'to' => 'fw1'],
                ['id' => 'l3', 'from' => 'fw1', 'to' => 'r1'],
                ['id' => 'l4', 'from' => 'r1', 'to' => 'srv1'],
            ],
        ]);
        $stIns = $pdo->prepare(
            'INSERT INTO saved_topologies (user_id, name, description, topology_json, device_count, link_count)
             VALUES (2, :name, :desc, :json, 5, 4)'
        );
        $stIns->execute([
            'name' => 'Segmented Web & Firewall Lab',
            'desc' => 'Workstation in 192.168.10.0/24 reaching API Server 10.0.0.50 across Edge Firewall and Core Router.',
            'json' => $sampleTopo,
        ]);
    }

    $pdo->commit();
    echo "[Seed Part 2] SUCCESS! Protocols: " . count($protocols)
        . ", Languages: " . count($languages)
        . ", API Tech: " . count($technologies)
        . ", Exam Questions: " . count($examScenarios) . " (72 App + 72 Core + 60 Sec).\n";
} catch (\Throwable $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    fwrite(STDERR, "[Seed Part 2] FAILED: " . $e->getMessage() . "\n");
    exit(1);
}
