<?php

declare(strict_types=1);

namespace App\Services;

use App\Core\Database;
use App\Core\Env;
use PDO;
use Throwable;

/**
 * Dynamic SEO metadata, XML sitemap, robots.txt, and crawler HTML renderer
 * compatible with PHP 8.1+ shared/VPS Apache hosting without breaking React SPA routing.
 */
final class SeoService
{
    private const SITE_NAME = 'NETPROTOCOL EXPLORER';
    private const ORG_NAME = 'NETPROTOCOL EXPLORER PRO';

    private const REDIRECT_ALIASES = [
        '/protocol-explorer' => '/protocols',
        '/protocol-simulators' => '/simulators/protocols',
        '/topology-simulator' => '/simulators/topology',
        '/api-explorer' => '/technologies',
    ];

    private const BITCOIN_ALGOS = [
        'sha256' => [
            'title' => 'SHA-256 3D Compression & Avalanche Lab | ' . self::SITE_NAME,
            'description' => 'Visualize 64 FIPS 180-4 SHA-256 compression rounds, working registers a-h, message schedule expansion, and avalanche bit flips in 3D.',
            'canonical' => '/bitcoin/algorithms/sha256',
            'label' => 'SHA-256 3D Lab',
        ],
        'merkle-tree' => [
            'title' => 'Bitcoin Merkle Tree & SPV Proof 3D Lab | ' . self::SITE_NAME,
            'description' => 'Explore binary Merkle tree construction, double-SHA256 node hashing, and compact SPV inclusion proofs in interactive 3D.',
            'canonical' => '/bitcoin/algorithms/merkle-tree',
            'label' => 'Merkle Tree 3D Lab',
        ],
        'signature' => [
            'title' => 'BIP 340 Schnorr Signatures 3D Lab | ' . self::SITE_NAME,
            'description' => 'Step through Bitcoin secp256k1 BIP 340 Schnorr key generation, tagged challenge signing, and cryptographic verification.',
            'canonical' => '/bitcoin/algorithms/signature',
            'label' => 'BIP 340 Schnorr 3D Lab',
        ],
        'utxo' => [
            'title' => 'Bitcoin UTXO Selection & Change Output 3D Lab | ' . self::SITE_NAME,
            'description' => 'Inspect Unspent Transaction Output (UTXO) coin selection, input summation, miner fee calculation, and change creation in 3D.',
            'canonical' => '/bitcoin/algorithms/utxo',
            'label' => 'UTXO 3D Lab',
        ],
        'transaction' => [
            'title' => 'Bitcoin SegWit Transaction Serialization 3D Lab | ' . self::SITE_NAME,
            'description' => 'Assemble and serialize SegWit Bitcoin transactions byte by byte, inspecting witness data, virtual bytes, and RBF flags.',
            'canonical' => '/bitcoin/algorithms/transaction',
            'label' => 'Transaction Serialization 3D Lab',
        ],
        'mining' => [
            'title' => 'Bitcoin Proof-of-Work Mining & Nonce 3D Lab | ' . self::SITE_NAME,
            'description' => 'Simulate 80-byte block header double-SHA256 hashing, difficulty target comparisons, and Proof-of-Work nonce discovery in 3D.',
            'canonical' => '/bitcoin/algorithms/mining',
            'label' => 'Mining & PoW 3D Lab',
        ],
        'blockchain' => [
            'title' => 'Blockchain Hash Pointers & Tamper Detection 3D Lab | ' . self::SITE_NAME,
            'description' => 'Test cryptographic prev-hash block linking and observe how mutating historical block data invalidates downstream blocks.',
            'canonical' => '/bitcoin/algorithms/blockchain',
            'label' => 'Blockchain Links 3D Lab',
        ],
    ];

    public static function resolveBaseUrl(): string
    {
        $configured = rtrim((string) Env::get('FRONTEND_URL', Env::get('APP_URL', '')), '/');
        $host = trim((string) ($_SERVER['HTTP_HOST'] ?? ''));

        if ($host !== '' && preg_match('/^[a-z0-9.-]+(:[0-9]{1,5})?$/i', $host)) {
            $isHttps = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
                || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
            $scheme = $isHttps ? 'https' : 'http';

            if ($configured !== '' && !str_contains($configured, 'your-domain.example')) {
                $configuredHost = parse_url($configured, PHP_URL_HOST);
                $reqHostOnly = strtolower(explode(':', $host)[0]);
                if ($configuredHost && strtolower($configuredHost) === $reqHostOnly) {
                    return $configured;
                }
            }
            return $scheme . '://' . $host;
        }

        if ($configured !== '' && !str_contains($configured, 'your-domain.example')) {
            return $configured;
        }

        return 'http://localhost:5173';
    }

    public static function normalizePath(string $rawPath): string
    {
        $path = (string) parse_url($rawPath, PHP_URL_PATH);
        $path = trim($path);
        if ($path === '' || $path === '/') {
            return '/';
        }
        return '/' . trim($path, '/');
    }

    /**
     * Canonical static public indexable routes for sitemap & SSR metadata.
     */
    public static function staticPublicRoutes(): array
    {
        return [
            '/' => [
                'title' => self::SITE_NAME . ' | Learn Internet Protocols, Networking & Cybersecurity',
                'description' => 'Interactive platform for learning 39+ internet protocols, running 2D/3D network simulations, inspecting packets byte-by-byte, practicing cybersecurity defense, and exploring Bitcoin cryptography.',
                'canonical' => '/',
                'changefreq' => 'weekly',
                'priority' => '1.0',
                'ogType' => 'website',
            ],
            '/protocols' => [
                'title' => 'Internet & Network Protocol Explorer | ' . self::SITE_NAME,
                'description' => 'Browse and filter core internet and security protocols by OSI layer, TCP/IP stack, port number, RFC specification, packet headers, and threat mitigations.',
                'canonical' => '/protocols',
                'changefreq' => 'weekly',
                'priority' => '0.9',
                'ogType' => 'website',
            ],
            '/simulators/protocols' => [
                'title' => '2D & 3D Network Protocol Simulators | ' . self::SITE_NAME,
                'description' => 'Interactive 2D and 3D packet-level simulations for TCP 3-way handshake, TLS 1.3, DNS resolution, DHCP, HTTP/2, BGP, ARP, and MITM security flows.',
                'canonical' => '/simulators/protocols',
                'changefreq' => 'weekly',
                'priority' => '0.9',
                'ogType' => 'website',
            ],
            '/simulators/topology' => [
                'title' => 'Interactive Network Topology Simulator | ' . self::SITE_NAME,
                'description' => 'Design LAN/WAN topologies with routers, switches, firewalls, and servers, then simulate shortest-path packet routing, subnet checks, and port filtering.',
                'canonical' => '/simulators/topology',
                'changefreq' => 'weekly',
                'priority' => '0.8',
                'ogType' => 'website',
            ],
            '/packet-inspector' => [
                'title' => 'Packet Inspector & Header Byte Analyzer | ' . self::SITE_NAME,
                'description' => 'Dissect Ethernet II, IPv4/IPv6, TCP flags, UDP, DNS, and HTTP frames byte-by-byte with synchronized hexadecimal and ASCII offset highlighting.',
                'canonical' => '/packet-inspector',
                'changefreq' => 'monthly',
                'priority' => '0.8',
                'ogType' => 'website',
            ],
            '/languages' => [
                'title' => 'Programming Languages for Networking & Backend | ' . self::SITE_NAME,
                'description' => 'Compare 30 programming languages by socket APIs, concurrency models, backend frameworks, syntax patterns, and network engineering strengths.',
                'canonical' => '/languages',
                'changefreq' => 'monthly',
                'priority' => '0.7',
                'ogType' => 'website',
            ],
            '/technologies' => [
                'title' => 'API Architectures Explorer (REST, GraphQL, gRPC) | ' . self::SITE_NAME,
                'description' => 'Compare 10 API architectures including REST, GraphQL, gRPC, WebSockets, Webhooks, SOAP, JSON-RPC, XML-RPC, OpenAPI, and Server-Sent Events.',
                'canonical' => '/technologies',
                'changefreq' => 'monthly',
                'priority' => '0.7',
                'ogType' => 'website',
            ],
            '/web-dev-lab' => [
                'title' => 'Full-Stack Web Development Lab (React & PHP 8) | ' . self::SITE_NAME,
                'description' => 'Explore end-to-end modern web development modules covering React 19 UI architecture, Fetch API requests, PHP 8 REST endpoints, PDO, and MySQL design.',
                'canonical' => '/web-dev-lab',
                'changefreq' => 'monthly',
                'priority' => '0.7',
                'ogType' => 'website',
            ],
            '/tools' => [
                'title' => '20 Networking & Security Utilities (CIDR, Subnet, DNS) | ' . self::SITE_NAME,
                'description' => 'Use 20 interactive networking and security tools including CIDR/VLSM subnet calculators, Base64/JWT decoders, hash generators, regex testers, and CLI guides.',
                'canonical' => '/tools',
                'changefreq' => 'monthly',
                'priority' => '0.8',
                'ogType' => 'website',
            ],
            '/projects' => [
                'title' => 'Hands-On Networking & Protocol Projects | ' . self::SITE_NAME,
                'description' => 'Build real-world network engineering projects covering socket framing, HTTP servers, DNS parsers, TLS security auditing, and packet telemetry.',
                'canonical' => '/projects',
                'changefreq' => 'monthly',
                'priority' => '0.7',
                'ogType' => 'website',
            ],
            '/netpro-ai' => [
                'title' => 'NETPRO AI Networking & Security Study Assistant | ' . self::SITE_NAME,
                'description' => 'Ask technical questions about TCP/IP, DNS, TLS, cybersecurity, and programming with NETPRO AI grounded in NETPROTOCOL EXPLORER knowledge data.',
                'canonical' => '/netpro-ai',
                'changefreq' => 'weekly',
                'priority' => '0.7',
                'ogType' => 'website',
            ],
            '/bitcoin' => [
                'title' => 'Bitcoin Learning Center — Cryptography & 3D Labs | ' . self::SITE_NAME,
                'description' => 'Master Bitcoin fundamentals across 18 interactive lessons and 3D algorithm labs covering SHA-256, Merkle trees, BIP 340 Schnorr signatures, UTXOs, and Proof of Work.',
                'canonical' => '/bitcoin',
                'changefreq' => 'weekly',
                'priority' => '0.9',
                'ogType' => 'website',
            ],
            '/bitcoin/simulator' => [
                'title' => 'Bitcoin P2P Network & Payment Simulator | ' . self::SITE_NAME,
                'description' => 'Simulate Bitcoin peer-to-peer wallet broadcast, node validation, mempool relay, Stratum V2 mining jobs, and confirmed UTXO settlement in 3D.',
                'canonical' => '/bitcoin/simulator',
                'changefreq' => 'monthly',
                'priority' => '0.8',
                'ogType' => 'website',
            ],
            '/bitcoin/mempool' => [
                'title' => 'Bitcoin Mempool, RBF & CPFP Fee Market Lab | ' . self::SITE_NAME,
                'description' => 'Experiment with mempool fee rate ordering, BIP 125 Replace-by-Fee (RBF), and Child-Pays-for-Parent (CPFP) transaction acceleration.',
                'canonical' => '/bitcoin/mempool',
                'changefreq' => 'monthly',
                'priority' => '0.7',
                'ogType' => 'website',
            ],
            '/bitcoin/final-lab' => [
                'title' => 'Bitcoin End-to-End Payment Capstone Lab | ' . self::SITE_NAME,
                'description' => 'Run a complete educational Bitcoin payment lifecycle from keypair generation and SegWit signing to mempool prioritization and Proof-of-Work confirmation.',
                'canonical' => '/bitcoin/final-lab',
                'changefreq' => 'monthly',
                'priority' => '0.7',
                'ogType' => 'website',
            ],
            '/cookie-policy' => [
                'title' => 'Cookie & Privacy Policy | ' . self::SITE_NAME,
                'description' => 'Review strictly necessary session cookies, optional analytics and functional preferences, and consent withdrawal controls for NETPROTOCOL EXPLORER.',
                'canonical' => '/cookie-policy',
                'changefreq' => 'yearly',
                'priority' => '0.3',
                'ogType' => 'website',
            ],
        ];
    }

    public static function generateSitemapXml(?string $baseUrl = null): string
    {
        $base = rtrim($baseUrl ?: self::resolveBaseUrl(), '/');
        $entries = [];

        foreach (self::staticPublicRoutes() as $path => $meta) {
            $entries[] = [
                'loc' => $base . $meta['canonical'],
                'lastmod' => null,
                'changefreq' => $meta['changefreq'],
                'priority' => $meta['priority'],
            ];
        }

        foreach (self::BITCOIN_ALGOS as $meta) {
            $entries[] = [
                'loc' => $base . $meta['canonical'],
                'lastmod' => null,
                'changefreq' => 'monthly',
                'priority' => '0.7',
            ];
        }

        // Append published protocol detail URLs and Bitcoin lessons directly from MySQL
        try {
            $pdo = Database::connection();
            $protoRows = $pdo->query(
                'SELECT slug, updated_at FROM protocols WHERE is_published = 1 ORDER BY popularity_score DESC, id ASC'
            )->fetchAll(PDO::FETCH_ASSOC) ?: [];

            foreach ($protoRows as $row) {
                $slug = trim((string) ($row['slug'] ?? ''));
                if ($slug === '') {
                    continue;
                }
                $lastmod = !empty($row['updated_at']) ? date('Y-m-d', strtotime((string) $row['updated_at'])) : null;
                $entries[] = [
                    'loc' => $base . '/protocols/' . rawurlencode($slug),
                    'lastmod' => $lastmod,
                    'changefreq' => 'monthly',
                    'priority' => '0.8',
                ];
            }

            $lessonRows = $pdo->query(
                'SELECT lesson_number FROM bitcoin_lessons ORDER BY lesson_number ASC'
            )->fetchAll(PDO::FETCH_COLUMN) ?: [];

            foreach ($lessonRows as $num) {
                $lessonNum = (int) $num;
                if ($lessonNum < 1) {
                    continue;
                }
                $entries[] = [
                    'loc' => $base . '/bitcoin/lessons/' . $lessonNum,
                    'lastmod' => null,
                    'changefreq' => 'monthly',
                    'priority' => '0.7',
                ];
            }
        } catch (Throwable) {
            // If DB is temporarily unavailable, emit canonical static entries cleanly.
        }

        $xml = "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n";
        $xml .= "<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">\n";
        foreach ($entries as $entry) {
            $xml .= "  <url>\n";
            $xml .= '    <loc>' . htmlspecialchars($entry['loc'], ENT_XML1 | ENT_QUOTES, 'UTF-8') . "</loc>\n";
            if (!empty($entry['lastmod'])) {
                $xml .= '    <lastmod>' . htmlspecialchars($entry['lastmod'], ENT_XML1 | ENT_QUOTES, 'UTF-8') . "</lastmod>\n";
            }
            $xml .= '    <changefreq>' . htmlspecialchars($entry['changefreq'], ENT_XML1 | ENT_QUOTES, 'UTF-8') . "</changefreq>\n";
            $xml .= '    <priority>' . htmlspecialchars($entry['priority'], ENT_XML1 | ENT_QUOTES, 'UTF-8') . "</priority>\n";
            $xml .= "  </url>\n";
        }
        $xml .= "</urlset>\n";

        return $xml;
    }

    public static function generateRobotsTxt(?string $baseUrl = null): string
    {
        $base = rtrim($baseUrl ?: self::resolveBaseUrl(), '/');

        $lines = [
            'User-agent: *',
            'Allow: /',
            'Allow: /assets/',
            '',
            '# Internal infrastructure & administrative consoles',
            'Disallow: /api/',
            'Disallow: /backend/',
            'Disallow: /database/',
            'Disallow: /control-center',
            'Disallow: /admin',
            '',
            '# Private user dashboards & utility workspaces',
            'Disallow: /dashboard',
            'Disallow: /profile',
            'Disallow: /account',
            'Disallow: /settings',
            'Disallow: /security-settings',
            'Disallow: /sessions',
            'Disallow: /bookmarks',
            'Disallow: /exams',
            'Disallow: /api-playground',
            '',
            '# Authentication & verification endpoints',
            'Disallow: /login',
            'Disallow: /register',
            'Disallow: /forgot-password',
            'Disallow: /reset-password',
            'Disallow: /verify-email',
            'Disallow: /resend-verification',
            'Disallow: /2fa-verify',
            'Disallow: /account-recovery',
            'Disallow: /auth/',
            '',
            'Sitemap: ' . $base . '/sitemap.xml',
            '',
        ];

        return implode("\n", $lines);
    }

    public static function resolveRouteMeta(string $rawPath, ?string $baseUrl = null): array
    {
        $base = rtrim($baseUrl ?: self::resolveBaseUrl(), '/');
        $path = self::normalizePath($rawPath);

        if (isset(self::REDIRECT_ALIASES[$path])) {
            return [
                'status' => 301,
                'redirect' => self::REDIRECT_ALIASES[$path],
                'robots' => 'noindex, follow',
            ];
        }

        $static = self::staticPublicRoutes();
        if (isset($static[$path])) {
            $item = $static[$path];
            return [
                'status' => 200,
                'redirect' => null,
                'title' => $item['title'],
                'description' => $item['description'],
                'canonical' => $base . $item['canonical'],
                'robots' => 'index, follow',
                'ogType' => $item['ogType'],
                'ogImage' => $base . '/og-image.png',
                'schemas' => self::buildSchemas($item['title'], $item['description'], $base . $item['canonical'], $base),
            ];
        }

        // Canonicalize secondary Bitcoin sub-routes cleanly
        $bitcoinCanonAliases = [
            '/bitcoin/lessons' => '/bitcoin',
            '/bitcoin/algorithms' => '/bitcoin/algorithms/sha256',
            '/bitcoin/hash-lab' => '/bitcoin/algorithms/sha256',
            '/bitcoin/block-explorer' => '/bitcoin/algorithms/merkle-tree',
            '/bitcoin/utxo-lab' => '/bitcoin/algorithms/utxo',
            '/bitcoin/transaction-lab' => '/bitcoin/algorithms/transaction',
            '/bitcoin/mining-lab' => '/bitcoin/algorithms/mining',
        ];
        if (isset($bitcoinCanonAliases[$path])) {
            $target = $bitcoinCanonAliases[$path];
            $meta = $static[$target] ?? self::BITCOIN_ALGOS[basename($target)] ?? $static['/bitcoin'];
            $canonPath = $meta['canonical'] ?? $target;
            return [
                'status' => 200,
                'redirect' => null,
                'title' => $meta['title'],
                'description' => $meta['description'],
                'canonical' => $base . $canonPath,
                'robots' => 'index, follow',
                'ogType' => 'website',
                'ogImage' => $base . '/og-image.png',
                'schemas' => self::buildSchemas($meta['title'], $meta['description'], $base . $canonPath, $base),
            ];
        }

        if (str_starts_with($path, '/bitcoin/algorithms/')) {
            $slug = substr($path, strlen('/bitcoin/algorithms/'));
            if (isset(self::BITCOIN_ALGOS[$slug])) {
                $algo = self::BITCOIN_ALGOS[$slug];
                return [
                    'status' => 200,
                    'redirect' => null,
                    'title' => $algo['title'],
                    'description' => $algo['description'],
                    'canonical' => $base . $algo['canonical'],
                    'robots' => 'index, follow',
                    'ogType' => 'website',
                    'ogImage' => $base . '/og-image.png',
                    'schemas' => self::buildSchemas($algo['title'], $algo['description'], $base . $algo['canonical'], $base),
                ];
            }
        }

        if (preg_match('#^/protocols/([a-z0-9-]+)$#i', $path, $m)) {
            $slug = strtolower($m[1]);
            try {
                $pdo = Database::connection();
                $stmt = $pdo->prepare(
                    'SELECT name, acronym, summary, osi_layer, default_port, updated_at
                     FROM protocols WHERE slug = :slug AND is_published = 1 LIMIT 1'
                );
                $stmt->execute(['slug' => $slug]);
                $proto = $stmt->fetch(PDO::FETCH_ASSOC);
                if ($proto) {
                    $title = $proto['name'] . ' Protocol Guide — Layer, Ports & Security | ' . self::SITE_NAME;
                    $desc = trim((string) ($proto['summary'] ?? ''));
                    if ($desc === '') {
                        $desc = 'Detailed technical reference for the ' . $proto['name'] . ' protocol including headers, packet flow, and security posture.';
                    }
                    $canon = $base . '/protocols/' . rawurlencode($slug);
                    return [
                        'status' => 200,
                        'redirect' => null,
                        'title' => $title,
                        'description' => $desc,
                        'canonical' => $canon,
                        'robots' => 'index, follow',
                        'ogType' => 'article',
                        'ogImage' => $base . '/og-image.png',
                        'schemas' => self::buildSchemas($title, $desc, $canon, $base, 'TechArticle'),
                    ];
                }
            } catch (Throwable) {
                // Fall through if DB unreachable
            }
        }

        if (preg_match('#^/bitcoin/lessons/([0-9]+)$#', $path, $m)) {
            $num = (int) $m[1];
            if ($num >= 1 && $num <= 18) {
                $title = sprintf('Bitcoin Lesson %02d — Cryptography & Consensus | %s', $num, self::SITE_NAME);
                $desc = "Interactive Bitcoin Lesson {$num} covering protocol mechanics, cryptographic verification, and hands-on steps.";
                try {
                    $pdo = Database::connection();
                    $stmt = $pdo->prepare(
                        'SELECT title, summary FROM bitcoin_lessons WHERE lesson_number = :num LIMIT 1'
                    );
                    $stmt->execute(['num' => $num]);
                    $row = $stmt->fetch(PDO::FETCH_ASSOC);
                    if ($row) {
                        $title = sprintf('Bitcoin Lesson %02d: %s | %s', $num, $row['title'], self::SITE_NAME);
                        if (!empty($row['summary'])) {
                            $desc = (string) $row['summary'];
                        }
                    }
                } catch (Throwable) {
                    // Use deterministic fallback
                }
                $canon = $base . '/bitcoin/lessons/' . $num;
                return [
                    'status' => 200,
                    'redirect' => null,
                    'title' => $title,
                    'description' => $desc,
                    'canonical' => $canon,
                    'robots' => 'index, follow',
                    'ogType' => 'article',
                    'ogImage' => $base . '/og-image.png',
                    'schemas' => self::buildSchemas($title, $desc, $canon, $base, 'TechArticle'),
                ];
            }
        }

        $privatePrefixes = [
            '/login', '/register', '/forgot-password', '/reset-password',
            '/verify-email', '/resend-verification', '/2fa-verify', '/account-recovery',
            '/auth', '/dashboard', '/api-playground', '/exams', '/bookmarks',
            '/settings', '/profile', '/account', '/security-settings', '/sessions',
            '/admin', '/control-center', '/unauthorized', '/403',
        ];
        foreach ($privatePrefixes as $prefix) {
            if ($path === $prefix || str_starts_with($path, $prefix . '/')) {
                return [
                    'status' => 200,
                    'redirect' => null,
                    'title' => self::SITE_NAME . ' | Workspace',
                    'description' => 'Authenticated workspace and account access for NETPROTOCOL EXPLORER PRO.',
                    'canonical' => $base . $path,
                    'robots' => 'noindex, nofollow',
                    'ogType' => 'website',
                    'ogImage' => $base . '/og-image.png',
                    'schemas' => [],
                ];
            }
        }

        return [
            'status' => 404,
            'redirect' => null,
            'title' => 'Page Not Found (404) | ' . self::SITE_NAME,
            'description' => 'The requested page does not exist on NETPROTOCOL EXPLORER.',
            'canonical' => $base . $path,
            'robots' => 'noindex, nofollow',
            'ogType' => 'website',
            'ogImage' => $base . '/og-image.png',
            'schemas' => [],
        ];
    }

    public static function injectMetaIntoHtml(string $html, array $meta): string
    {
        $titleEsc = htmlspecialchars((string) ($meta['title'] ?? self::SITE_NAME), ENT_QUOTES, 'UTF-8');
        $descEsc = htmlspecialchars((string) ($meta['description'] ?? ''), ENT_QUOTES, 'UTF-8');
        $canonEsc = htmlspecialchars((string) ($meta['canonical'] ?? ''), ENT_QUOTES, 'UTF-8');
        $robotsEsc = htmlspecialchars((string) ($meta['robots'] ?? 'index, follow'), ENT_QUOTES, 'UTF-8');
        $ogTypeEsc = htmlspecialchars((string) ($meta['ogType'] ?? 'website'), ENT_QUOTES, 'UTF-8');
        $ogImgEsc = htmlspecialchars((string) ($meta['ogImage'] ?? '/og-image.png'), ENT_QUOTES, 'UTF-8');

        $html = preg_replace('/<title>.*?<\/title>/is', "<title>{$titleEsc}</title>", $html, 1) ?? $html;
        $html = preg_replace('/<meta\s+name="description"[^>]*>/is', '', $html) ?? $html;
        $html = preg_replace('/<meta\s+name="robots"[^>]*>/is', '', $html) ?? $html;
        $html = preg_replace('/<link\s+rel="canonical"[^>]*>/is', '', $html) ?? $html;
        $html = preg_replace('/<meta\s+property="og:[^>]*>/is', '', $html) ?? $html;
        $html = preg_replace('/<meta\s+name="twitter:[^>]*>/is', '', $html) ?? $html;
        $html = preg_replace('/<script\s+type="application\/ld\+json"[^>]*>.*?<\/script>/is', '', $html) ?? $html;

        $injected = "\n    <meta name=\"description\" content=\"{$descEsc}\" data-np-seo=\"managed\" />"
            . "\n    <meta name=\"robots\" content=\"{$robotsEsc}\" data-np-seo=\"managed\" />"
            . "\n    <link rel=\"canonical\" href=\"{$canonEsc}\" data-np-seo=\"managed\" />"
            . "\n    <meta property=\"og:type\" content=\"{$ogTypeEsc}\" data-np-seo=\"managed\" />"
            . "\n    <meta property=\"og:site_name\" content=\"" . self::SITE_NAME . "\" data-np-seo=\"managed\" />"
            . "\n    <meta property=\"og:title\" content=\"{$titleEsc}\" data-np-seo=\"managed\" />"
            . "\n    <meta property=\"og:description\" content=\"{$descEsc}\" data-np-seo=\"managed\" />"
            . "\n    <meta property=\"og:url\" content=\"{$canonEsc}\" data-np-seo=\"managed\" />"
            . "\n    <meta property=\"og:image\" content=\"{$ogImgEsc}\" data-np-seo=\"managed\" />"
            . "\n    <meta name=\"twitter:card\" content=\"summary_large_image\" data-np-seo=\"managed\" />"
            . "\n    <meta name=\"twitter:title\" content=\"{$titleEsc}\" data-np-seo=\"managed\" />"
            . "\n    <meta name=\"twitter:description\" content=\"{$descEsc}\" data-np-seo=\"managed\" />"
            . "\n    <meta name=\"twitter:image\" content=\"{$ogImgEsc}\" data-np-seo=\"managed\" />";

        foreach (($meta['schemas'] ?? []) as $schema) {
            $json = json_encode($schema, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
            if ($json !== false) {
                $injected .= "\n    <script type=\"application/ld+json\" data-np-seo-schema=\"true\">{$json}</script>";
            }
        }

        return preg_replace('/<\/head>/i', $injected . "\n  </head>", $html, 1) ?? $html;
    }

    private static function buildSchemas(
        string $title,
        string $description,
        string $canonicalUrl,
        string $baseUrl,
        string $primaryType = 'WebPage'
    ): array {
        $schemas = [
            [
                '@context' => 'https://schema.org',
                '@type' => 'WebSite',
                'name' => self::SITE_NAME,
                'url' => $baseUrl . '/',
                'potentialAction' => [
                    '@type' => 'SearchAction',
                    'target' => $baseUrl . '/protocols?search={search_term_string}',
                    'query-input' => 'required name=search_term_string',
                ],
            ],
        ];

        if ($primaryType === 'TechArticle') {
            $schemas[] = [
                '@context' => 'https://schema.org',
                '@type' => 'TechArticle',
                'headline' => $title,
                'description' => $description,
                'mainEntityOfPage' => $canonicalUrl,
                'publisher' => [
                    '@type' => 'Organization',
                    'name' => self::ORG_NAME,
                    'url' => $baseUrl . '/',
                ],
            ];
        } else {
            $schemas[] = [
                '@context' => 'https://schema.org',
                '@type' => 'WebPage',
                'name' => $title,
                'description' => $description,
                'url' => $canonicalUrl,
                'isPartOf' => [
                    '@type' => 'WebSite',
                    'name' => self::SITE_NAME,
                    'url' => $baseUrl . '/',
                ],
            ];
        }

        return $schemas;
    }
}
