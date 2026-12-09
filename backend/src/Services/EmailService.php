<?php

declare(strict_types=1);

namespace App\Services;

/**
 * Configurable SMTP email service with strict RFC 5321/5322 headers, CRLF normalization,
 * base64 MIME transfer encoding, and honest delivery reporting (never fakes delivery).
 */
final class EmailService
{
    public static function isConfigured(array $mailConfig): bool
    {
        return !empty($mailConfig['enabled'])
            && !empty($mailConfig['host'])
            && !empty($mailConfig['username'])
            && !empty($mailConfig['password']);
    }

    public static function sendTemplate(
        array $mailConfig,
        string $toEmail,
        string $subject,
        string $heading,
        string $bodyHtml,
        ?string $ctaLabel = null,
        ?string $ctaUrl = null
    ): array {
        if (!self::isConfigured($mailConfig)) {
            return [
                'sent' => false,
                'configured' => false,
                'message' => 'SMTP email delivery is not configured on this server.',
            ];
        }

        $safeHeading = htmlspecialchars($heading, ENT_QUOTES, 'UTF-8');
        $ctaBlock = '';
        if ($ctaLabel && $ctaUrl) {
            $safeLabel = htmlspecialchars($ctaLabel, ENT_QUOTES, 'UTF-8');
            $safeUrl = htmlspecialchars($ctaUrl, ENT_QUOTES, 'UTF-8');
            $ctaBlock = "<p style=\"margin:24px 0;\"><a href=\"{$safeUrl}\" style=\"background:#0284c7;color:#ffffff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:600;display:inline-block;\">{$safeLabel}</a></p>";
        }

        $html = "<!doctype html><html><body style=\"font-family:Inter,Arial,sans-serif;background:#f8fafc;padding:24px;color:#0f172a;\">"
            . "<div style=\"max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;padding:28px;\">"
            . "<div style=\"font-size:13px;font-weight:700;letter-spacing:0.06em;color:#0284c7;\">NETPROTOCOL EXPLORER</div>"
            . "<h1 style=\"font-size:20px;margin:12px 0 8px;color:#0f172a;\">{$safeHeading}</h1>"
            . "<div style=\"font-size:14px;line-height:1.6;color:#334155;\">{$bodyHtml}</div>"
            . $ctaBlock
            . "<hr style=\"border:none;border-top:1px solid #e2e8f0;margin:24px 0;\"/>"
            . "<p style=\"font-size:12px;color:#64748b;\">If you did not request this action, please review your security settings immediately.</p>"
            . "</div></body></html>";

        $plainText = trim(strip_tags(str_replace(['<br>', '<br/>', '</p>', '</h1>'], "\n", $bodyHtml)));
        if ($ctaLabel && $ctaUrl) {
            $plainText .= "\n\n{$ctaLabel}: {$ctaUrl}";
        }

        return self::sendSmtp($mailConfig, $toEmail, $subject, $html, $plainText);
    }

    public static function sendOtpEmail(array $mailConfig, string $toEmail, string $fullName, string $otpCode, string $purpose = 'registration'): array
    {
        $safeName = htmlspecialchars($fullName ?: 'Learner', ENT_QUOTES, 'UTF-8');
        $safeOtp = htmlspecialchars($otpCode, ENT_QUOTES, 'UTF-8');
        $purposeLabel = $purpose === 'email_change'
            ? 'confirm your updated email address on NETPROTOCOL EXPLORER PRO'
            : 'registering with NETPROTOCOL EXPLORER PRO';

        $body = "<p>Hello {$safeName},</p>"
            . "<p>Thank you for {$purposeLabel}.</p>"
            . '<p>Your email verification code is:</p>'
            . "<div style=\"margin:20px 0;padding:18px;border-radius:10px;background:#0f172a;color:#22d3ee;text-align:center;font-family:monospace;font-size:32px;font-weight:800;letter-spacing:10px;\">{$safeOtp}</div>"
            . '<p><strong>This code expires in 10 minutes.</strong></p>'
            . '<p style="font-size:13px;color:#475569;">For your security:<br>'
            . '&bull; Never share this code.<br>'
            . '&bull; Our team will never ask you for your OTP.<br>'
            . '&bull; If you did not initiate this registration, ignore this email.</p>'
            . '<p>Regards,<br><strong>NETPROTOCOL EXPLORER PRO Team</strong></p>';

        $plainName = trim(strip_tags($fullName ?: 'Learner'));
        $plainText = "Hello {$plainName},\r\n\r\n"
            . "Thank you for registering with NETPROTOCOL EXPLORER PRO.\r\n\r\n"
            . "Your email verification code is: {$otpCode}\r\n\r\n"
            . "This code expires in 10 minutes.\r\n\r\n"
            . "For your security:\r\n"
            . "- Never share this code.\r\n"
            . "- Our team will never ask you for your OTP.\r\n"
            . "- If you did not initiate this registration, ignore this email.\r\n\r\n"
            . "Regards,\r\nNETPROTOCOL EXPLORER PRO Team";

        if (!self::isConfigured($mailConfig)) {
            return [
                'sent' => false,
                'configured' => false,
                'message' => 'SMTP email delivery is not configured on this server.',
            ];
        }

        $html = "<!doctype html><html><body style=\"font-family:Inter,Arial,sans-serif;background:#f8fafc;padding:24px;color:#0f172a;\">"
            . "<div style=\"max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;padding:28px;\">"
            . "<div style=\"font-size:13px;font-weight:700;letter-spacing:0.06em;color:#0284c7;\">NETPROTOCOL EXPLORER PRO</div>"
            . "<h1 style=\"font-size:20px;margin:12px 0 12px;color:#0f172a;\">Verify Your Email Address</h1>"
            . "<div style=\"font-size:14px;line-height:1.6;color:#334155;\">{$body}</div>"
            . "<hr style=\"border:none;border-top:1px solid #e2e8f0;margin:24px 0 16px;\">"
            . "<p style=\"font-size:12px;color:#64748b;margin:0;\">Automated security message from NETPROTOCOL EXPLORER PRO.</p>"
            . '</div></body></html>';

        return self::sendSmtp($mailConfig, $toEmail, 'Verify Your Email — NETPROTOCOL EXPLORER PRO', $html, $plainText);
    }

    private static function sanitizeEmailAddress(string $email): ?string
    {
        $clean = strtolower(trim(str_replace(["\r", "\n"], '', $email)));
        if ($clean === '' || !filter_var($clean, FILTER_VALIDATE_EMAIL)) {
            return null;
        }
        return $clean;
    }

    private static function encodeMimeHeader(string $value): string
    {
        $clean = trim(str_replace(["\r", "\n"], '', $value));
        if ($clean === '') {
            return '';
        }
        if (preg_match('/[^\x20-\x7E]/', $clean) === 1) {
            return '=?UTF-8?B?' . base64_encode($clean) . '?=';
        }
        return $clean;
    }

    private static function encodeBase64Chunked(string $content): string
    {
        return rtrim(chunk_split(base64_encode($content), 76, "\r\n"));
    }

    private static function sendSmtp(array $cfg, string $to, string $subject, string $htmlBody, ?string $plainBody = null): array
    {
        $recipient = self::sanitizeEmailAddress($to);
        if ($recipient === null) {
            return ['sent' => false, 'configured' => true, 'message' => 'Recipient email address is invalid.'];
        }

        $sender = self::sanitizeEmailAddress((string) ($cfg['from'] ?? ''))
            ?? self::sanitizeEmailAddress((string) ($cfg['username'] ?? ''));
        if ($sender === null) {
            return ['sent' => false, 'configured' => true, 'message' => 'SMTP sender email address (MAIL_FROM_ADDRESS) is missing or invalid.'];
        }

        $host = trim((string) ($cfg['host'] ?? ''));
        $port = (int) ($cfg['port'] ?? 587);
        $encryption = strtolower(trim((string) ($cfg['encryption'] ?? 'tls')));
        $transport = $encryption === 'ssl' ? "ssl://{$host}:{$port}" : "tcp://{$host}:{$port}";

        $sock = @stream_socket_client($transport, $errno, $errstr, 12);
        if (!$sock) {
            return [
                'sent' => false,
                'configured' => true,
                'recipient' => $recipient,
                'message' => "SMTP connection failed: {$errstr}",
            ];
        }

        stream_set_timeout($sock, 15);

        try {
            $read = static function () use ($sock): string {
                $data = '';
                while (($line = fgets($sock, 1024)) !== false) {
                    $data .= $line;
                    if (strlen($line) < 4 || $line[3] === ' ') {
                        break;
                    }
                }
                $meta = stream_get_meta_data($sock);
                if (!empty($meta['timed_out'])) {
                    throw new \RuntimeException('SMTP server response timed out.');
                }
                return $data;
            };
            $cmd = static function (string $command, int $expectedCode) use ($sock, $read): string {
                $written = @fwrite($sock, $command . "\r\n");
                if ($written === false) {
                    throw new \RuntimeException('Failed to write command to SMTP socket.');
                }
                $resp = $read();
                if ((int) substr($resp, 0, 3) !== $expectedCode) {
                    throw new \RuntimeException('SMTP rejected command: ' . trim(strtok($resp, "\r\n") ?: $resp));
                }
                return $resp;
            };

            $banner = $read();
            if ((int) substr($banner, 0, 3) !== 220) {
                throw new \RuntimeException('Invalid SMTP greeting: ' . trim($banner));
            }

            $senderDomain = substr(strrchr($sender, '@') ?: '@localhost', 1);
            $ehloHost = preg_match('/^[a-z0-9.-]+$/i', $senderDomain) ? $senderDomain : 'localhost';

            $cmd("EHLO {$ehloHost}", 250);
            if ($encryption === 'tls') {
                $cmd('STARTTLS', 220);
                if (!@stream_socket_enable_crypto($sock, true, STREAM_CRYPTO_METHOD_TLS_CLIENT)) {
                    throw new \RuntimeException('Failed to negotiate STARTTLS with SMTP server.');
                }
                stream_set_timeout($sock, 15);
                $cmd("EHLO {$ehloHost}", 250);
            }

            $cmd('AUTH LOGIN', 334);
            $cmd(base64_encode((string) $cfg['username']), 334);
            $cmd(base64_encode((string) $cfg['password']), 235);

            $fromName = (string) ($cfg['from_name'] ?? 'NETPROTOCOL EXPLORER PRO');
            $cleanSubject = str_replace(["\r", "\n"], '', $subject);

            $cmd("MAIL FROM:<{$sender}>", 250);
            $cmd("RCPT TO:<{$recipient}>", 250);
            $cmd('DATA', 354);

            $headers = [
                'Date: ' . date(DATE_RFC2822),
                'Message-ID: <' . bin2hex(random_bytes(12)) . "@{$ehloHost}>",
                'From: ' . self::encodeMimeHeader($fromName) . " <{$sender}>",
                "To: <{$recipient}>",
                "Reply-To: <{$sender}>",
                'Subject: ' . self::encodeMimeHeader($cleanSubject),
                'MIME-Version: 1.0',
            ];

            $normalizedHtml = preg_replace("/\r\n|\r|\n/", "\r\n", $htmlBody) ?? $htmlBody;

            if ($plainBody !== null) {
                $normalizedPlain = preg_replace("/\r\n|\r|\n/", "\r\n", $plainBody) ?? $plainBody;
                $boundary = 'npe_alt_' . bin2hex(random_bytes(8));
                $headers[] = "Content-Type: multipart/alternative; boundary=\"{$boundary}\"";
                $payload = "--{$boundary}\r\n"
                    . "Content-Type: text/plain; charset=UTF-8\r\n"
                    . "Content-Transfer-Encoding: base64\r\n\r\n"
                    . self::encodeBase64Chunked($normalizedPlain) . "\r\n\r\n"
                    . "--{$boundary}\r\n"
                    . "Content-Type: text/html; charset=UTF-8\r\n"
                    . "Content-Transfer-Encoding: base64\r\n\r\n"
                    . self::encodeBase64Chunked($normalizedHtml) . "\r\n\r\n"
                    . "--{$boundary}--";
            } else {
                $headers[] = 'Content-Type: text/html; charset=UTF-8';
                $headers[] = 'Content-Transfer-Encoding: base64';
                $payload = self::encodeBase64Chunked($normalizedHtml);
            }

            $rawMessage = implode("\r\n", $headers) . "\r\n\r\n" . $payload;
            $stuffedMessage = preg_replace('/^\./m', '..', $rawMessage) ?? $rawMessage;

            $dataResp = $cmd($stuffedMessage . "\r\n.", 250);
            @fwrite($sock, "QUIT\r\n");
            @fclose($sock);

            return [
                'sent' => true,
                'configured' => true,
                'recipient' => $recipient,
                'sender' => $sender,
                'smtp_response' => trim(strtok($dataResp, "\r\n") ?: '250 OK'),
                'message' => 'Email delivered via SMTP.',
            ];
        } catch (\Throwable $e) {
            @fclose($sock);
            return [
                'sent' => false,
                'configured' => true,
                'recipient' => $recipient,
                'sender' => $sender,
                'message' => $e->getMessage(),
            ];
        }
    }
}
