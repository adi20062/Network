<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Core\AuthContext;
use App\Core\Database;
use App\Core\Request;
use App\Core\Response;
use App\Core\Validator;
use App\Services\ActivityLogger;
use PDO;

/**
 * Persists meaningful learning progress, bookmarks, and challenge attempts for the protocol simulator catalog.
 */
final class SimulatorController
{
    public const VALID_SIMULATORS = [
        'tcp-handshake',
        'tcp-transmission',
        'udp-communication',
        'dns-resolution',
        'http-request',
        'https-tls',
        'dhcp-assignment',
        'icmp-ping-traceroute',
        'smtp-delivery',
        'websocket-comm',
        'bgp-routing',
        'ipsec-tunnel',
        'quic-http3',
        'ssh-connection',
        'webrtc-communication',
        'doh-resolution',
        'dnssec-validation',
        'pop3-mail',
        'imap-mail',
        'ftp-transfer',
        'smb-file',
        'http-proxy',
        'socks5-proxy',
        'reverse-proxy',
        'captive-portal',
        'ipv4-routing',
        'ipv6-ndp',
        'ntp-sync',
        'tls-overview',
        'wifi-association',
        'wpa3-sae',
        'radius-auth',
        'wireguard-vpn',
        'modbus-tcp',
    ];

    public static function listProgress(Request $request): void
    {
        $userId = AuthContext::id();
        if ($userId === null) {
            Response::ok('Guest simulator state.', [
                'progress' => [],
                'bookmarks' => [],
                'attempts' => [],
            ]);
        }

        $pdo = Database::connection();

        $pStmt = $pdo->prepare('SELECT * FROM protocol_simulator_progress WHERE user_id = :uid');
        $pStmt->execute(['uid' => $userId]);
        $progressRows = $pStmt->fetchAll(PDO::FETCH_ASSOC) ?: [];
        $progress = [];
        foreach ($progressRows as $r) {
            $r['last_completed_step'] = (int) $r['last_completed_step'];
            $r['total_steps'] = (int) $r['total_steps'];
            $r['best_challenge_score'] = (int) $r['best_challenge_score'];
            $r['attempt_count'] = (int) $r['attempt_count'];
            $progress[$r['simulator_id']] = $r;
        }

        $bStmt = $pdo->prepare('SELECT simulator_id FROM protocol_simulator_bookmarks WHERE user_id = :uid');
        $bStmt->execute(['uid' => $userId]);
        $bookmarks = $bStmt->fetchAll(PDO::FETCH_COLUMN) ?: [];

        $aStmt = $pdo->prepare(
            'SELECT simulator_id, selected_option, is_correct, score_percent, created_at
             FROM protocol_simulator_attempts
             WHERE user_id = :uid
             ORDER BY created_at DESC LIMIT 30'
        );
        $aStmt->execute(['uid' => $userId]);
        $attempts = $aStmt->fetchAll(PDO::FETCH_ASSOC) ?: [];

        Response::ok('Simulator progress retrieved.', [
            'progress' => $progress,
            'bookmarks' => $bookmarks,
            'attempts' => $attempts,
        ]);
    }

    public static function saveProgress(Request $request): void
    {
        $userId = (int) AuthContext::id();
        $data = $request->body();
        $errors = Validator::validate($data, [
            'simulator_id' => 'required|max:80',
            'status' => 'required|in:not_started,in_progress,completed',
        ]);
        $simId = trim((string) ($data['simulator_id'] ?? ''));
        if (!in_array($simId, self::VALID_SIMULATORS, true)) {
            $errors['simulator_id'][] = 'Unknown protocol simulator ID.';
        }
        if (!empty($errors)) {
            Response::error('Validation failed.', 422, $errors);
        }

        $status = (string) $data['status'];
        $lastStep = max(0, min(100, (int) ($data['last_completed_step'] ?? 0)));
        $totalSteps = max(1, min(100, (int) ($data['total_steps'] ?? 1)));
        $scenario = mb_substr(trim((string) ($data['scenario'] ?? 'success')), 0, 80);

        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'INSERT INTO protocol_simulator_progress
             (user_id, simulator_id, status, last_completed_step, total_steps, last_scenario, completed_at)
             VALUES (:uid, :sid, :st, :ls, :ts, :sc, :comp)
             ON DUPLICATE KEY UPDATE
               status = IF(status = "completed" AND VALUES(status) != "not_started", "completed", VALUES(status)),
               last_completed_step = GREATEST(last_completed_step, VALUES(last_completed_step)),
               total_steps = VALUES(total_steps),
               last_scenario = VALUES(last_scenario),
               completed_at = IF(VALUES(status) = "completed", COALESCE(completed_at, NOW()), completed_at)'
        );
        $stmt->execute([
            'uid' => $userId,
            'sid' => $simId,
            'st' => $status,
            'ls' => $lastStep,
            'ts' => $totalSteps,
            'sc' => $scenario ?: 'success',
            'comp' => $status === 'completed' ? date('Y-m-d H:i:s') : null,
        ]);

        if ($status === 'completed') {
            ActivityLogger::log($userId, 'simulator.completed', 'simulator', null, "Completed protocol simulator: {$simId}", $request);
        }

        Response::ok('Simulator progress saved.', ['simulator_id' => $simId, 'status' => $status]);
    }

    public static function toggleBookmark(Request $request): void
    {
        $userId = (int) AuthContext::id();
        $simId = trim((string) $request->param('id'));
        if (!in_array($simId, self::VALID_SIMULATORS, true)) {
            Response::error('Unknown protocol simulator ID.', 404);
        }

        $pdo = Database::connection();
        $check = $pdo->prepare('SELECT id FROM protocol_simulator_bookmarks WHERE user_id = :uid AND simulator_id = :sid LIMIT 1');
        $check->execute(['uid' => $userId, 'sid' => $simId]);

        if ($check->fetch()) {
            $pdo->prepare('DELETE FROM protocol_simulator_bookmarks WHERE user_id = :uid AND simulator_id = :sid')
                ->execute(['uid' => $userId, 'sid' => $simId]);
            Response::ok('Simulator bookmark removed.', ['bookmarked' => false]);
        }

        $pdo->prepare('INSERT INTO protocol_simulator_bookmarks (user_id, simulator_id) VALUES (:uid, :sid)')
            ->execute(['uid' => $userId, 'sid' => $simId]);
        Response::ok('Simulator bookmarked.', ['bookmarked' => true]);
    }

    public static function submitChallenge(Request $request): void
    {
        $userId = (int) AuthContext::id();
        $simId = trim((string) $request->param('id'));
        if (!in_array($simId, self::VALID_SIMULATORS, true)) {
            Response::error('Unknown protocol simulator ID.', 404);
        }

        $data = $request->body();
        $selectedOption = trim((string) ($data['selected_option'] ?? ''));
        $isCorrect = filter_var($data['is_correct'] ?? false, FILTER_VALIDATE_BOOLEAN);
        if ($selectedOption === '') {
            Response::error('selected_option is required.', 422);
        }

        $score = $isCorrect ? 100 : 0;
        $pdo = Database::connection();

        $pdo->prepare(
            'INSERT INTO protocol_simulator_attempts (user_id, simulator_id, selected_option, is_correct, score_percent)
             VALUES (:uid, :sid, :opt, :ok, :sc)'
        )->execute([
            'uid' => $userId,
            'sid' => $simId,
            'opt' => mb_substr($selectedOption, 0, 120),
            'ok' => $isCorrect ? 1 : 0,
            'sc' => $score,
        ]);

        $pdo->prepare(
            'INSERT INTO protocol_simulator_progress
             (user_id, simulator_id, status, best_challenge_score, attempt_count, completed_at)
             VALUES (:uid, :sid, :st, :sc, 1, :comp)
             ON DUPLICATE KEY UPDATE
               best_challenge_score = GREATEST(best_challenge_score, VALUES(best_challenge_score)),
               attempt_count = attempt_count + 1,
               status = IF(VALUES(best_challenge_score) = 100, "completed", status),
               completed_at = IF(VALUES(best_challenge_score) = 100, COALESCE(completed_at, NOW()), completed_at)'
        )->execute([
            'uid' => $userId,
            'sid' => $simId,
            'st' => $isCorrect ? 'completed' : 'in_progress',
            'sc' => $score,
            'comp' => $isCorrect ? date('Y-m-d H:i:s') : null,
        ]);

        ActivityLogger::log($userId, 'simulator.challenge', 'simulator', null, "Challenge attempt on {$simId} (score={$score}%)", $request);
        Response::ok('Challenge attempt recorded.', [
            'simulator_id' => $simId,
            'is_correct' => $isCorrect,
            'score_percent' => $score,
        ]);
    }
}
