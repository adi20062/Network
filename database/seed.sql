-- ============================================================================
-- NETPROTOCOL EXPLORER PRO - Seed Data (Idempotent)
-- Demo accounts:
--   Admin:   admin@netprotocol.dev   / Admin@12345
--   Student: learner@netprotocol.dev / Learner@12345
-- ============================================================================

USE `netprotocol_explorer_pro`;

-- 1. Roles
INSERT INTO `roles` (`id`, `name`, `display_name`, `description`, `is_system`) VALUES
  (1, 'admin', 'Administrator', 'Full platform, user, content, and system configuration access', 1),
  (2, 'instructor', 'Instructor', 'Can author and manage protocols, exams, and educational modules', 1),
  (3, 'student', 'Learner', 'Standard registered learner with progress, bookmark, and exam access', 1)
ON DUPLICATE KEY UPDATE
  `display_name` = VALUES(`display_name`),
  `description` = VALUES(`description`);

-- 2. Permissions
INSERT INTO `permissions` (`id`, `name`, `module`, `description`) VALUES
  (1, 'protocols.view', 'protocols', 'View published protocols'),
  (2, 'protocols.manage', 'protocols', 'Create, update, and delete protocols'),
  (3, 'learning.track', 'learning', 'Track personal learning and project progress'),
  (4, 'exams.take', 'exams', 'Take certification quizzes and view attempt history'),
  (5, 'exams.manage', 'exams', 'Manage exam categories and questions'),
  (6, 'admin.dashboard', 'admin', 'Access admin console and system metrics'),
  (7, 'users.manage', 'users', 'Manage user roles and account status'),
  (8, 'settings.manage', 'admin', 'Modify platform-wide admin settings')
ON DUPLICATE KEY UPDATE
  `description` = VALUES(`description`);

-- 3. Role-Permission Mapping
INSERT IGNORE INTO `role_permissions` (`role_id`, `permission_id`) VALUES
  (1, 1), (1, 2), (1, 3), (1, 4), (1, 5), (1, 6), (1, 7), (1, 8),
  (2, 1), (2, 2), (2, 3), (2, 4), (2, 5),
  (3, 1), (3, 3), (3, 4);

-- 4. Demo Users (Passwords hashed with bcrypt)
INSERT INTO `users` (`id`, `uuid`, `full_name`, `username`, `email`, `password_hash`, `bio`, `status`, `email_verified_at`) VALUES
  (1, '11111111-1111-4111-8111-111111111111', 'System Administrator', 'netadmin', 'admin@netprotocol.dev', '$2y$12$ngGV8C/L4n/Nh9kzyHbqueUGUzgVunj5h2/cPB.KfZixXQ6oO0Z6m', 'Principal Network Architect & Platform Administrator', 'active', NOW()),
  (2, '22222222-2222-4222-8222-222222222222', 'Alex Rivera', 'alexlearner', 'learner@netprotocol.dev', '$2y$12$TcZuq8ikclwm2KCcC6Z2HumML6Ihb913iaIEptUcfY.WScWxniRhm', 'Systems & Network Engineering Student', 'active', NOW())
ON DUPLICATE KEY UPDATE
  `full_name` = VALUES(`full_name`),
  `status` = VALUES(`status`);

INSERT IGNORE INTO `user_roles` (`user_id`, `role_id`, `assigned_by`) VALUES
  (1, 1, 1),
  (2, 3, 1);

INSERT IGNORE INTO `user_settings` (`user_id`, `theme`, `compact_sidebar`, `email_notifications`, `exam_reminders`, `preferred_code_language`, `daily_goal_minutes`) VALUES
  (1, 'dark', 0, 1, 1, 'python', 45),
  (2, 'dark', 0, 1, 1, 'javascript', 30);

-- 5. Categories
INSERT INTO `categories` (`id`, `name`, `slug`, `description`, `icon`, `sort_order`, `is_active`) VALUES
  (1, 'Web & Application Protocols', 'web-application', 'Core application-layer protocols powering browsers, APIs, and real-time web communication.', 'Globe', 1, 1),
  (2, 'Transport Layer Protocols', 'transport-layer', 'End-to-end host communication, congestion control, reliability, and multiplexing.', 'ArrowLeftRight', 2, 1),
  (3, 'Naming & Directory Services', 'naming-directory', 'Distributed resolution, host discovery, and dynamic IP address assignment.', 'Compass', 3, 1),
  (4, 'Security & Cryptography', 'security-cryptography', 'Transport encryption, authentication handshakes, and secure remote tunneling.', 'ShieldCheck', 4, 1),
  (5, 'Routing & Network Diagnostics', 'routing-diagnostics', 'Internetwork path selection, autonomous system routing, and link reachability.', 'Network', 5, 1),
  (6, 'Messaging & Real-Time Streaming', 'messaging-streaming', 'Event-driven pub/sub, IoT telemetry, and bidirectional streaming protocols.', 'Radio', 6, 1)
ON DUPLICATE KEY UPDATE
  `name` = VALUES(`name`),
  `description` = VALUES(`description`);

-- 6. Protocols
INSERT INTO `protocols` (`id`, `category_id`, `name`, `slug`, `acronym`, `osi_layer`, `tcp_ip_layer`, `default_port`, `transport_protocol`, `rfc_number`, `difficulty`, `summary`, `is_secure`, `is_published`, `popularity_score`, `created_by`) VALUES
  (1, 1, 'Hypertext Transfer Protocol (HTTP/1.1 & HTTP/2)', 'http', 'HTTP', 'Application', 'Application', '80 / 443', 'TCP', 'RFC 9110 / RFC 9113', 'Beginner', 'Stateless request-response application protocol forming the foundation of data exchange on the World Wide Web.', 0, 1, 98, 1),
  (2, 1, 'HTTP Secure (HTTPS)', 'https', 'HTTPS', 'Application', 'Application', '443', 'TCP (TLS)', 'RFC 9110 / RFC 8446', 'Beginner', 'Encrypted HTTP over Transport Layer Security providing confidentiality, integrity, and server authentication.', 1, 1, 99, 1),
  (3, 2, 'Transmission Control Protocol', 'tcp', 'TCP', 'Transport', 'Transport', 'N/A (Port-based)', 'IP', 'RFC 9293', 'Beginner', 'Connection-oriented, reliable, ordered byte-stream delivery protocol with flow and congestion control.', 0, 1, 97, 1),
  (4, 2, 'User Datagram Protocol', 'udp', 'UDP', 'Transport', 'Transport', 'N/A (Port-based)', 'IP', 'RFC 768', 'Beginner', 'Lightweight connectionless datagram protocol optimized for low-latency streaming, DNS, and gaming.', 0, 1, 91, 1),
  (5, 3, 'Domain Name System', 'dns', 'DNS', 'Application', 'Application', '53', 'UDP / TCP', 'RFC 1035', 'Beginner', 'Hierarchical distributed naming system translating human-readable domain names into IP addresses and records.', 0, 1, 95, 1),
  (6, 4, 'Transport Layer Security 1.3', 'tls-1-3', 'TLS 1.3', 'Presentation', 'Application', '443 (Typical)', 'TCP', 'RFC 8446', 'Intermediate', 'Modern cryptographic protocol delivering 1-RTT handshakes, forward secrecy, and authenticated encryption.', 1, 1, 94, 1),
  (7, 6, 'WebSocket Protocol', 'websocket', 'WS / WSS', 'Application', 'Application', '80 / 443', 'TCP', 'RFC 6455', 'Intermediate', 'Full-duplex persistent communication channel upgraded from an HTTP handshake for real-time applications.', 1, 1, 89, 1),
  (8, 4, 'Secure Shell', 'ssh', 'SSH', 'Application', 'Application', '22', 'TCP', 'RFC 4251', 'Intermediate', 'Cryptographic network protocol for secure remote login, command execution, and port forwarding over untrusted networks.', 1, 1, 92, 1),
  (9, 5, 'Internet Control Message Protocol', 'icmp', 'ICMP', 'Network', 'Internet', 'N/A (IP Proto 1)', 'IP', 'RFC 792', 'Beginner', 'Diagnostic and error-reporting protocol used by ping and traceroute to signal network reachability issues.', 0, 1, 86, 1),
  (10, 5, 'Border Gateway Protocol', 'bgp', 'BGP-4', 'Application', 'Application', '179', 'TCP', 'RFC 4271', 'Advanced', 'Exterior gateway path-vector routing protocol exchanging reachability information between Autonomous Systems.', 0, 1, 84, 1),
  (11, 2, 'QUIC Transport Protocol', 'quic', 'QUIC', 'Transport', 'Application', '443', 'UDP', 'RFC 9000', 'Advanced', 'Multiplexed, encrypted, UDP-based transport protocol powering HTTP/3 with zero-RTT connection resumption.', 1, 1, 90, 1),
  (12, 6, 'Message Queuing Telemetry Transport', 'mqtt', 'MQTT', 'Application', 'Application', '1883 / 8883', 'TCP', 'OASIS MQTT 5.0', 'Intermediate', 'Lightweight publish-subscribe messaging transport designed for constrained IoT devices and unreliable links.', 1, 1, 85, 1)
ON DUPLICATE KEY UPDATE
  `summary` = VALUES(`summary`),
  `popularity_score` = VALUES(`popularity_score`);

-- 7. Protocol Details
INSERT INTO `protocol_details` (`protocol_id`, `overview`, `how_it_works`, `packet_structure`, `handshake_flow`, `use_cases`, `advantages`, `limitations`, `security_notes`) VALUES
  (1, 'HTTP is an extensible client-server protocol where user agents send structured requests (GET, POST, PUT, DELETE) and servers reply with status codes, headers, and message bodies.', 'HTTP/1.1 reuses persistent TCP connections with sequential pipelining limits, whereas HTTP/2 introduces binary framing, header compression (HPACK), and multiplexed streams over a single TCP connection.', 'Start Line (Method / URI / Version or Status Code) + CRLF + Header Fields + Blank Line + Optional Message Body.', 'TCP 3-Way Handshake -> HTTP Request -> Server Processing -> HTTP Response -> Keep-Alive Reuse or FIN Close.', 'RESTful APIs, web pages, static asset delivery, microservices.', 'Human-readable semantics, stateless scalability, rich caching directives (ETag, Cache-Control).', 'Plaintext HTTP lacks confidentiality and is susceptible to MITM tampering; HTTP/2 can suffer TCP head-of-line blocking.', 'Always deploy HTTPS in production and configure HSTS, CSP, and strict CORS policies.'),
  (2, 'HTTPS layers HTTP semantics directly inside an encrypted TLS session so headers, cookies, URLs, and payloads remain confidential in transit.', 'Clients establish TCP connectivity, negotiate TLS 1.2/1.3 cipher suites and validate X.509 certificates, then stream encrypted HTTP frames.', 'TCP Header + TLS Record Header (Content Type, Legacy Version, Length) + Encrypted HTTP Payload + AEAD Auth Tag.', 'TCP SYN/SYN-ACK/ACK -> TLS ClientHello/ServerHello + CertificateVerify -> Encrypted HTTP Request/Response.', 'E-commerce, authentication flows, banking APIs, SaaS applications.', 'Prevents eavesdropping, verifies server identity via PKI, enables HTTP/2 and browser security APIs.', 'Slight initial handshake latency and certificate lifecycle management overhead.', 'Enforce TLS 1.2+, disable weak ciphers, enable OCSP stapling and HSTS.'),
  (3, 'TCP guarantees in-order, lossless byte-stream delivery across best-effort IP networks using sequence numbers, acknowledgments, and sliding windows.', 'A sender segments application bytes, numbers each byte, awaits cumulative or selective ACKs, retransmits lost segments, and adapts transmission rate via congestion control (CUBIC/BBR).', '20-byte minimum header: Source Port (16b), Dest Port (16b), Seq Num (32b), Ack Num (32b), Flags (SYN, ACK, FIN, RST, PSH), Window Size, Checksum.', '3-Way Handshake: Client SYN -> Server SYN-ACK -> Client ACK. Teardown: FIN -> ACK -> FIN -> ACK.', 'Web traffic, SSH, database connections, file transfers (FTP/SFTP), email (SMTP).', 'Reliable ordered delivery, built-in flow control and congestion avoidance.', 'Higher latency than UDP due to handshake and head-of-line blocking on packet loss.', 'Susceptible to SYN floods without SYN cookies; use TLS above TCP for encryption.'),
  (4, 'UDP provides minimal-overhead, stateless datagram transport with optional checksum verification and no delivery or ordering guarantees.', 'Applications encapsulate discrete messages into UDP datagrams that the network forwards independently without connection setup or retransmission.', '8-byte fixed header: Source Port (16b), Destination Port (16b), Length (16b), Checksum (16b) + Payload.', 'Connectionless: Client sends datagram immediately; server optionally replies directly.', 'DNS queries, VoIP, live video streaming, multiplayer gaming, QUIC/HTTP3.', 'Ultra-low overhead, zero handshake delay, supports broadcast and multicast.', 'Packets may arrive out of order, duplicated, or dropped silently.', 'Validate payload sizes and implement source verification to prevent UDP amplification attacks.'),
  (5, 'DNS maps domain names (such as api.example.com) to IPv4 (A), IPv6 (AAAA), mail (MX), and service records across a global tree of root, TLD, and authoritative servers.', 'A stub resolver queries a recursive resolver, which checks its TTL cache or iteratively queries Root -> TLD -> Authoritative nameservers until an answer is returned.', '12-byte Header (Transaction ID, Flags, Counts) + Question Section + Answer/Authority/Additional Resource Records.', 'Client Query (UDP 53) -> Recursive Cache Lookup / Iterative Resolution -> Authoritative Response (or TCP 53 for large payloads).', 'Every internet lookup, service discovery (SRV), email authentication (SPF/DKIM/DMARC TXT records).', 'Distributed scalability, aggressive TTL caching, fault tolerance via secondary nameservers.', 'Plaintext UDP DNS leaks visited domains and can be spoofed.', 'Adopt DNSSEC for record authenticity and DoH/DoT for transport privacy.'),
  (6, 'TLS 1.3 streamlines cryptographic negotiation by removing obsolete ciphers (RC4, SHA-1, RSA key transport) and mandating ephemeral Diffie-Hellman (ECDHE) for forward secrecy.', 'The client sends key shares inside its very first ClientHello, allowing the server to derive session keys and send encrypted certificates in a single round trip.', '5-byte Record Header + Encrypted Handshake / Application Data Record (TLSPlaintext/TLSCiphertext).', 'ClientHello (+ key_share) -> ServerHello (+ key_share + EncryptedExtensions + Certificate + Finished) -> Client Finished + App Data.', 'HTTPS websites, secure APIs, gRPC over TLS, DoT/DoH.', '1-RTT handshake (0-RTT resumption), mandatory Perfect Forward Secrecy, smaller attack surface.', 'Middleboxes doing legacy TLS inspection must adapt to encrypted server certificates.', 'Disable 0-RTT for non-idempotent state-changing requests to prevent replay attacks.'),
  (7, 'WebSocket establishes a persistent, bidirectional TCP channel over a single HTTP/1.1 Upgrade handshake, avoiding repeated HTTP polling overhead.', 'Once upgraded (HTTP 101 Switching Protocols), both client and server exchange lightweight framed messages independently at any time.', 'FIN/Opcode (1B) + Mask bit & Payload Len + Optional 32-bit Masking Key (client-to-server) + Payload.', 'HTTP GET with Upgrade: websocket & Sec-WebSocket-Key -> HTTP 101 Switching Protocols -> Bidirectional Frame Exchange.', 'Live chat, collaborative editors, real-time telemetry dashboards, trading tickers.', 'Low per-frame overhead (2-14 bytes), true server push, wide browser support.', 'Stateful connections complicate horizontal load balancing and require sticky sessions or pub/sub backplanes.', 'Always use wss:// over TLS and validate the Origin header plus session tokens during handshake.'),
  (8, 'SSH provides encrypted terminal access, secure file copy (SCP/SFTP), and TCP port tunneling using public-key host verification and user authentication.', 'After TCP connection and version exchange, client and server negotiate algorithms, perform Diffie-Hellman key exchange, authenticate host keys, and authenticate the user.', 'Packet Length + Padding Length + Payload + Random Padding + MAC (or AEAD tag).', 'TCP Handshake -> Protocol Version Exchange -> Key Exchange (KEX) -> User Auth (Ed25519 Key / Password) -> Multiplexed Channels.', 'Server administration, Git over SSH, CI/CD automated deployments, bastion jump hosts.', 'Strong mutual authentication, channel multiplexing, built-in tunneling.', 'Mismanaged authorized_keys or password auth exposed to the internet attracts brute-force bots.', 'Prefer Ed25519 keys, disable root password login, and enforce Fail2ban or MFA.'),
  (9, 'ICMP operates directly inside IPv4 (and ICMPv6 for IPv6) to convey operational feedback such as Destination Unreachable, Time Exceeded, and Echo Request/Reply.', 'Network routers and hosts emit ICMP messages when packets cannot be delivered or TTL expires, enabling diagnostic utilities like ping and traceroute.', 'Type (8b) + Code (8b) + Checksum (16b) + Rest of Header (32b) + Optional Data Payload.', 'Echo Request (Type 8) -> Echo Reply (Type 0); or TTL=0 -> Time Exceeded (Type 11).', 'Reachability checks (ping), path discovery (traceroute), Path MTU Discovery.', 'Built into every IP stack, indispensable for troubleshooting network partitions.', 'Often rate-limited or filtered by firewalls, and historically abused in ICMP flood attacks.', 'Rate-limit ICMP responses at perimeter firewalls without blocking Path MTU Discovery.'),
  (10, 'BGP-4 glues the internet together by exchanging IP prefix reachability (NLRI) and AS-PATH attributes across Autonomous Systems over TCP port 179.', 'BGP speakers form explicit peerings (eBGP between ASes, iBGP inside an AS), exchange full routing tables initially, and send incremental UPDATE messages on topology changes.', '16-byte Marker + 2-byte Length + 1-byte Type (OPEN, UPDATE, NOTIFICATION, KEEPALIVE) + Message Body.', 'TCP 179 Handshake -> BGP OPEN -> BGP KEEPALIVE -> BGP UPDATE Prefix Exchange.', 'ISP peering, multi-homed enterprise networks, cloud direct connect, Kubernetes CNI overlays.', 'Scales to the entire global IPv4/IPv6 DFZ (~950k+ prefixes), rich policy control.', 'Slow convergence compared to IGPs; lacks built-in cryptographic prefix origin validation without RPKI.', 'Deploy RPKI Route Origin Validation (ROV), GTSM (TTL security), and TCP-AO/MD5 peering auth.'),
  (11, 'QUIC reimagines transport on top of UDP by integrating TLS 1.3 encryption directly into the transport handshake and multiplexing independent streams.', 'Because streams are independent at the transport layer, losing a UDP packet only stalls the affected stream rather than blocking all concurrent HTTP/3 requests.', 'Short/Long Header + Connection ID + Packet Number (encrypted) + Frames (STREAM, ACK, CRYPTO).', 'Initial Packet (ClientHello) -> Server Initial + Handshake (1-RTT total) -> Multiplexed Encrypted Streams.', 'HTTP/3 web delivery, mobile networks switching between Wi-Fi and 5G (Connection Migration).', 'Eliminates TCP+TLS sequential handshakes, solves transport head-of-line blocking, supports connection migration.', 'Higher CPU overhead per packet without kernel offload; some enterprise firewalls throttle UDP 443.', 'Ensure UDP rate-limiting does not break legitimate HTTP/3 traffic and validate retry tokens against amplification.'),
  (12, 'MQTT uses a central broker to decouple publishers and subscribers via hierarchical topics and configurable Quality of Service (QoS 0, 1, 2) guarantees.', 'Clients connect via a minimal 2-byte fixed header, subscribe to topic filters (e.g., sensors/+/temp), and exchange retained or queued messages.', 'Fixed Header (Packet Type + Flags + Remaining Length) + Variable Header + Payload.', 'TCP/TLS Connect -> MQTT CONNECT -> MQTT CONNACK -> SUBSCRIBE/SUBACK -> PUBLISH Flow.', 'IoT sensor networks, smart home telemetry, vehicle telematics, mobile push bridges.', 'Tiny bandwidth footprint, Last Will & Testament (LWT), configurable delivery guarantees.', 'Single broker can become a bottleneck unless clustered; plain port 1883 lacks encryption.', 'Run MQTTS (port 8883) with TLS client certificates or token auth and strict topic ACLs.')
ON DUPLICATE KEY UPDATE
  `overview` = VALUES(`overview`),
  `how_it_works` = VALUES(`how_it_works`);

-- 8. Protocol Code Examples
INSERT IGNORE INTO `protocol_examples` (`id`, `protocol_id`, `title`, `language`, `code_snippet`, `explanation`, `sort_order`) VALUES
  (1, 1, 'Fetch JSON over HTTP with Python urllib', 'python', 'import urllib.request\nimport json\n\nreq = urllib.request.Request(\n    "https://api.example.com/v1/status",\n    headers={"Accept": "application/json"}\n)\nwith urllib.request.urlopen(req, timeout=5) as res:\n    print(res.status, json.loads(res.read().decode()))', 'Demonstrates sending an HTTP GET request with custom Accept header and reading status + JSON body.', 1),
  (2, 1, 'HTTP Request via Fetch API in JavaScript', 'javascript', 'const response = await fetch("/api/protocols?limit=10", {\n  method: "GET",\n  credentials: "include",\n  headers: { "Accept": "application/json" }\n});\nconst payload = await response.json();\nconsole.log(payload.data);', 'Browser Fetch API call including session cookies via credentials: "include".', 2),
  (3, 3, 'TCP Echo Server in Python', 'python', 'import socket\n\nwith socket.socket(socket.AF_INET, socket.SOCK_STREAM) as srv:\n    srv.bind(("127.0.0.1", 9000))\n    srv.listen(5)\n    conn, addr = srv.accept()\n    with conn:\n        data = conn.recv(1024)\n        conn.sendall(data)', 'Creates a SOCK_STREAM TCP listener on port 9000 and echoes received bytes.', 1),
  (4, 4, 'UDP Datagram Client in Go', 'go', 'package main\n\nimport (\n    "fmt"\n    "net"\n)\n\nfunc main() {\n    conn, _ := net.Dial("udp", "127.0.0.1:9001")\n    defer conn.Close()\n    _, _ = conn.Write([]byte("PING"))\n    fmt.Println("UDP datagram sent")\n}', 'Sends a connectionless UDP datagram with zero handshake overhead.', 1),
  (5, 5, 'Resolve A & MX Records in PHP', 'php', '<?php\n$aRecords = dns_get_record("example.com", DNS_A);\n$mxRecords = dns_get_record("example.com", DNS_MX);\nprint_r(["A" => $aRecords, "MX" => $mxRecords]);', 'Uses PHP native DNS resolver helpers to inspect A and MX resource records.', 1),
  (6, 7, 'Browser WebSocket Client', 'javascript', 'const ws = new WebSocket("wss://echo.websocket.events");\nws.addEventListener("open", () => ws.send("Hello WebSocket!"));\nws.addEventListener("message", (event) => {\n  console.log("Received frame:", event.data);\n});', 'Upgrades an HTTPS connection to a full-duplex WSS channel.', 1);

-- 9. Programming Languages
INSERT INTO `programming_languages` (`id`, `name`, `slug`, `paradigm`, `networking_strength`, `ecosystem_libraries`, `description`, `sample_code`, `difficulty`, `is_published`) VALUES
  (1, 'Python', 'python', 'Multi-paradigm, Interpreted', 'Rapid prototyping, packet crafting, async I/O, network automation', 'asyncio, socket, scapy, httpx, paramiko, netmiko', 'Dominates network automation, security tooling, and asynchronous REST/WebSocket backends.', 'import asyncio\n\nasync def tcp_probe(host, port):\n    reader, writer = await asyncio.open_connection(host, port)\n    writer.close()\n    await writer.wait_closed()', 'Beginner', 1),
  (2, 'Go (Golang)', 'go', 'Compiled, Concurrent (CSP)', 'High-concurrency proxies, gRPC services, cloud-native networking', 'net, net/http, gRPC-Go, quic-go, gopacket', 'Powers Docker, Kubernetes, Caddy, and high-throughput microservices via lightweight goroutines.', 'ln, err := net.Listen("tcp", ":8080")\nif err != nil { log.Fatal(err) }', 'Intermediate', 1),
  (3, 'C', 'c', 'Procedural, Systems', 'Kernel network stacks, raw sockets, eBPF, ultra-low latency daemons', 'POSIX sockets, libpcap, OpenSSL, libuv', 'The foundation of Linux networking, TCP/IP stacks, nginx, curl, and packet capture engines.', 'int sockfd = socket(AF_INET, SOCK_STREAM, 0);', 'Advanced', 1),
  (4, 'Rust', 'rust', 'Systems, Memory-Safe', 'Zero-cost abstractions without memory corruption in proxies & TLS', 'tokio, hyper, rustls, quinn, pnet', 'Increasingly chosen for modern memory-safe DNS resolvers, TLS stacks, and edge proxies.', 'let listener = tokio::net::TcpListener::bind("127.0.0.1:8080").await?;', 'Advanced', 1),
  (5, 'JavaScript (Browser & Fetch)', 'javascript', 'Event-driven, Functional', 'Browser HTTP/Fetch, WebSockets, WebRTC, SSE client apps', 'Fetch API, WebSocket, WebRTC, WebTransport', 'Essential for building interactive protocol dashboards, real-time clients, and API consumers.', 'const res = await fetch("/api/health");', 'Beginner', 1),
  (6, 'PHP 8.2+', 'php', 'Server-side, Imperative/OOP', 'REST APIs, cURL integrations, PDO database backends, ReactPHP sockets', 'PDO, ext-curl, ext-sockets, Symfony HttpClient', 'Reliable server-side language powering secure RESTful backends and enterprise web platforms.', '$ch = curl_init("https://example.com"); curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);', 'Beginner', 1)
ON DUPLICATE KEY UPDATE
  `networking_strength` = VALUES(`networking_strength`);

-- 10. API Technologies
INSERT INTO `api_technologies` (`id`, `name`, `slug`, `architecture_style`, `transport_layer`, `data_format`, `summary`, `use_cases`, `pros_cons`, `sample_payload`, `is_published`) VALUES
  (1, 'REST (Representational State Transfer)', 'rest', 'Resource-Oriented', 'HTTP/1.1, HTTP/2, HTTP/3', 'JSON / XML', 'Stateless architectural style mapping CRUD operations onto standard HTTP verbs and resource URIs.', 'Public web APIs, SaaS backends, CRUD microservices.', 'Pros: Cacheable, ubiquitous tooling. Cons: Over-fetching or under-fetching on complex graphs.', '{\n  "success": true,\n  "data": { "protocol": "TLS 1.3", "port": 443 }\n}', 1),
  (2, 'gRPC', 'grpc', 'Remote Procedure Call', 'HTTP/2 (Multiplexed)', 'Protocol Buffers (Binary)', 'High-performance RPC framework featuring strict .proto contracts, code generation, and bidirectional streaming.', 'Internal microservice meshes, polyglot low-latency services.', 'Pros: Compact binary wire format, streaming. Cons: Less human-readable without reflection tools.', 'service ProtocolService {\n  rpc GetProtocol (ProtocolRequest) returns (ProtocolReply);\n}', 1),
  (3, 'GraphQL', 'graphql', 'Query Language & Schema', 'HTTP / WebSocket', 'JSON', 'Declarative API query language letting clients request the exact fields they need from a typed graph.', 'Frontend aggregation layers, mobile apps minimizing payload size.', 'Pros: Single endpoint, zero over-fetching. Cons: Complex query depth rate-limiting and HTTP caching.', 'query {\n  protocol(slug: "quic") { name defaultPort isSecure }\n}', 1),
  (4, 'Server-Sent Events (SSE)', 'sse', 'Unidirectional Stream', 'HTTP/1.1, HTTP/2', 'text/event-stream', 'Lightweight standard allowing servers to push live text events to browsers over a single long-lived HTTP response.', 'Live AI token streams, notifications, stock/build status feeds.', 'Pros: Auto-reconnect built into EventSource, simple HTTP. Cons: Server-to-client only.', 'event: progress\ndata: {"protocol":"http","percent":100}\n\n', 1)
ON DUPLICATE KEY UPDATE
  `summary` = VALUES(`summary`);

-- 11. Network Tools
INSERT INTO `network_tools` (`id`, `name`, `slug`, `category`, `platform`, `license_type`, `cli_syntax`, `summary`, `common_flags`, `official_docs_url`, `is_published`) VALUES
  (1, 'Wireshark', 'wireshark', 'Packet Capture', 'Windows, macOS, Linux', 'GPLv2 Open Source', 'wireshark -i eth0 -f "tcp port 443"', 'Industry-standard GUI packet analyzer inspecting live frames across hundreds of protocols.', 'Display filters: tcp.flags.syn == 1, dns, tls.handshake', 'https://www.wireshark.org/docs/', 1),
  (2, 'tcpdump', 'tcpdump', 'Packet Capture', 'Linux, macOS, BSD', 'BSD Open Source', 'tcpdump -i any -nn -s0 port 53 -w capture.pcap', 'Lightweight CLI packet sniffer ideal for headless servers and BPF capture pipelines.', '-nn (no DNS/port resolution), -i any, -w file.pcap, -X (hex/ASCII)', 'https://www.tcpdump.org/manpages/tcpdump.1.html', 1),
  (3, 'curl', 'curl', 'Diagnostics', 'Cross-platform', 'MIT / curl License', 'curl -Iv --http2 https://example.com', 'Versatile command-line transfer tool supporting HTTP/1.1, HTTP/2, HTTP/3, TLS inspection, and headers.', '-I (HEAD), -v (verbose TLS/headers), -X POST, -H, --resolve', 'https://curl.se/docs/', 1),
  (4, 'Nmap', 'nmap', 'Security Audit', 'Windows, macOS, Linux', 'NPSL Open Source', 'nmap -sV -sC -p 22,80,443 target.local', 'Network mapper for host discovery, port scanning, service fingerprinting, and NSE auditing.', '-sS (SYN scan), -sV (version), -O (OS detect), -Pn (skip ping)', 'https://nmap.org/book/man.html', 1),
  (5, 'dig', 'dig', 'DNS & Routing', 'Linux, macOS, Windows (BIND)', 'MPL-2.0 Open Source', 'dig @1.1.1.1 example.com AAAA +trace', 'Domain Information Groper for querying authoritative DNS records, TTLs, and DNSSEC chains.', '+short, +trace, +dnssec, MX/TXT/SRV record types', 'https://bind9.readthedocs.io/', 1),
  (6, 'iperf3', 'iperf3', 'Load Testing', 'Linux, macOS, Windows', 'BSD Open Source', 'iperf3 -c 10.0.0.5 -P 4 -t 15', 'Active throughput benchmark measuring TCP/UDP bandwidth, jitter, and packet loss.', '-s (server), -c (client), -u (UDP mode), -P (parallel streams)', 'https://software.es.net/iperf/', 1)
ON DUPLICATE KEY UPDATE
  `summary` = VALUES(`summary`);

-- 12. Hands-On Projects
INSERT INTO `projects` (`id`, `title`, `slug`, `difficulty`, `estimated_hours`, `protocols_covered`, `summary`, `objectives`, `milestones_json`, `starter_repo_notes`, `is_published`) VALUES
  (1, 'Build a Multi-Client TCP Chat Server & Wire Protocol', 'tcp-chat-server', 'Beginner', 3.5, 'TCP, UTF-8 Framing', 'Implement a concurrent TCP chat server with length-prefixed frames so messages never split mid-read.', 'Understand TCP stream framing, non-blocking I/O, and graceful client disconnects.', '["Bind TCP socket & accept loop","Implement 4-byte length prefix framing","Broadcast messages across connected clients","Handle abrupt disconnects & SIGINT"]', 'Test locally with nc (netcat) or multiple terminal clients.', 1),
  (2, 'DNS Recursive Lookup & Packet Parser', 'dns-packet-parser', 'Intermediate', 5.0, 'UDP, DNS (RFC 1035)', 'Craft raw DNS wire-format query packets over UDP port 53 and decode compressed domain labels.', 'Master big-endian binary encoding, DNS header flags, and pointer compression (0xC0).', '["Encode 12-byte DNS header","Serialize QNAME labels","Send UDP datagram to 1.1.1.1:53","Decode A/AAAA RDATA & TTL"]', 'Compare your decoded output against dig +noall +answer.', 1),
  (3, 'HTTP/1.1 Static File Server with Caching Headers', 'http-static-server', 'Intermediate', 4.5, 'HTTP/1.1, TCP, MIME', 'Write an HTTP/1.1 server from raw sockets supporting Keep-Alive, ETag validation, and 404/304 responses.', 'Learn HTTP header parsing, path traversal prevention, and conditional caching.', '["Parse request line & headers","Serve files with Content-Type","Prevent ../ directory traversal","Implement ETag / If-None-Match 304"]', 'Verify compliance using curl -Iv and browser DevTools.', 1),
  (4, 'TLS 1.3 Certificate & Cipher Suite Inspector', 'tls-inspector', 'Advanced', 4.0, 'TLS 1.3, X.509, TCP', 'Build a CLI tool that connects to remote HTTPS hosts, inspects certificate SANs, expiry, and negotiated ALPN.', 'Understand PKI trust chains, SNI extension, and modern AEAD cipher suites.', '["Open TLS socket with SNI","Extract peer X.509 chain & SANs","Check expiration window","Report ALPN (h2 / http/1.1) & TLS version"]', 'Validate against expired and self-signed test endpoints.', 1)
ON DUPLICATE KEY UPDATE
  `summary` = VALUES(`summary`);

-- 13. Exam Categories, Questions & Options
INSERT INTO `exam_categories` (`id`, `name`, `slug`, `description`, `difficulty`, `duration_minutes`, `passing_percent`, `is_published`) VALUES
  (1, 'Core Network Protocols Foundations', 'core-protocols-foundations', 'Assess your understanding of HTTP, HTTPS, TCP, UDP, DNS, and OSI layering.', 'Beginner', 15, 70, 1),
  (2, 'Transport, Security & Cryptography', 'transport-security-crypto', 'Deep dive into TCP congestion control, TLS 1.3 handshakes, SSH, and QUIC.', 'Intermediate', 20, 75, 1),
  (3, 'Routing, Diagnostics & Architecture', 'routing-diagnostics-arch', 'Test BGP peering, ICMP diagnostics, REST vs gRPC, and packet capture workflows.', 'Advanced', 20, 75, 1)
ON DUPLICATE KEY UPDATE
  `description` = VALUES(`description`);

INSERT INTO `exam_questions` (`id`, `exam_category_id`, `protocol_id`, `question_text`, `explanation`, `difficulty`, `points`, `is_active`) VALUES
  (1, 1, 3, 'Which sequence of flags correctly represents a standard TCP 3-way handshake?', 'TCP establishes connections with SYN from the client, SYN-ACK from the server, and ACK from the client.', 'Beginner', 1, 1),
  (2, 1, 5, 'Which DNS record type maps a hostname directly to an IPv6 address?', 'A records map to IPv4 addresses while AAAA (quad-A) records map to 128-bit IPv6 addresses.', 'Beginner', 1, 1),
  (3, 1, 2, 'Which default TCP port is reserved for HTTPS traffic?', 'HTTPS runs HTTP over TLS on TCP port 443 by default (HTTP plaintext uses port 80).', 'Beginner', 1, 1),
  (4, 1, 4, 'Why do real-time VoIP and DNS queries commonly prefer UDP over TCP?', 'UDP avoids connection handshake latency and head-of-line retransmission stalls.', 'Beginner', 1, 1),
  (5, 2, 6, 'How many round trips (RTT) does a fresh TLS 1.3 handshake require before application data can be sent?', 'TLS 1.3 sends key_share in ClientHello, cutting the full handshake from 2-RTT (TLS 1.2) down to 1-RTT.', 'Intermediate', 1, 1),
  (6, 2, 11, 'Which underlying transport protocol does QUIC (HTTP/3) run on top of?', 'QUIC runs over UDP (typically port 443) and implements encrypted multiplexed streams in user space.', 'Intermediate', 1, 1),
  (7, 2, 7, 'Which HTTP status code confirms a successful WebSocket protocol upgrade?', 'HTTP 101 Switching Protocols indicates the server accepted the Upgrade: websocket request.', 'Intermediate', 1, 1),
  (8, 3, 10, 'What TCP port does Border Gateway Protocol (BGP-4) use to establish peer sessions?', 'BGP peers communicate reliably over TCP port 179.', 'Advanced', 1, 1),
  (9, 3, 9, 'Which ICMP message type is emitted by an intermediate router when a packet TTL reaches zero?', 'Routers return ICMP Time Exceeded (Type 11), which traceroute uses to map each hop.', 'Intermediate', 1, 1)
ON DUPLICATE KEY UPDATE
  `question_text` = VALUES(`question_text`);

INSERT IGNORE INTO `exam_options` (`id`, `question_id`, `option_text`, `is_correct`, `sort_order`) VALUES
  (1, 1, 'SYN -> SYN-ACK -> ACK', 1, 1),
  (2, 1, 'ACK -> SYN -> FIN', 0, 2),
  (3, 1, 'SYN -> FIN-ACK -> RST', 0, 3),
  (4, 1, 'PUSH -> SYN-ACK -> FIN', 0, 4),

  (5, 2, 'A', 0, 1),
  (6, 2, 'AAAA', 1, 2),
  (7, 2, 'CNAME', 0, 3),
  (8, 2, 'PTR', 0, 4),

  (9, 3, '22', 0, 1),
  (10, 3, '80', 0, 2),
  (11, 3, '443', 1, 3),
  (12, 3, '8080', 0, 4),

  (13, 4, 'UDP encrypts payloads automatically at the network layer', 0, 1),
  (14, 4, 'UDP eliminates handshake delay and retransmission head-of-line blocking', 1, 2),
  (15, 4, 'UDP guarantees ordered packet delivery on congested links', 0, 3),
  (16, 4, 'UDP uses a 40-byte header with built-in congestion windows', 0, 4),

  (17, 5, '1-RTT', 1, 1),
  (18, 5, '3-RTT', 0, 2),
  (19, 5, '4-RTT', 0, 3),
  (20, 5, '5-RTT', 0, 4),

  (21, 6, 'ICMP', 0, 1),
  (22, 6, 'SCTP', 0, 2),
  (23, 6, 'UDP', 1, 3),
  (24, 6, 'ARP', 0, 4),

  (25, 7, '200 OK', 0, 1),
  (26, 7, '101 Switching Protocols', 1, 2),
  (27, 7, '204 No Content', 0, 3),
  (28, 7, '307 Temporary Redirect', 0, 4),

  (29, 8, '53', 0, 1),
  (30, 8, '161', 0, 2),
  (31, 8, '179', 1, 3),
  (32, 8, '389', 0, 4),

  (33, 9, 'Echo Reply (Type 0)', 0, 1),
  (34, 9, 'Destination Unreachable (Type 3)', 0, 2),
  (35, 9, 'Time Exceeded (Type 11)', 1, 3),
  (36, 9, 'Redirect (Type 5)', 0, 4);

-- 14. Admin Settings
INSERT INTO `admin_settings` (`setting_key`, `setting_value`, `value_type`, `description`, `updated_by`) VALUES
  ('site_name', 'Netprotocol Explorer Pro', 'string', 'Platform display title', 1),
  ('registration_enabled', 'true', 'boolean', 'Allow new public user registrations', 1),
  ('email_verification_required', 'false', 'boolean', 'Require email verification before login (set true when SMTP is configured)', 1),
  ('maintenance_mode', 'false', 'boolean', 'Restrict non-admin access during maintenance windows', 1),
  ('max_login_attempts', '5', 'integer', 'Maximum failed login attempts per 15-minute window', 1),
  ('default_theme', 'dark', 'string', 'Default UI theme for new users', 1)
ON DUPLICATE KEY UPDATE
  `description` = VALUES(`description`);

-- 15. Sample Learner Progress, Bookmarks & Notifications
INSERT IGNORE INTO `learning_progress` (`user_id`, `protocol_id`, `status`, `progress_percent`, `study_minutes`, `completed_at`) VALUES
  (2, 1, 'completed', 100, 35, NOW()),
  (2, 3, 'in_progress', 60, 20, NULL),
  (2, 6, 'in_progress', 40, 15, NULL);

INSERT IGNORE INTO `protocol_bookmarks` (`user_id`, `protocol_id`, `personal_note`) VALUES
  (2, 2, 'Review HSTS and OCSP stapling notes before quiz'),
  (2, 11, 'Compare QUIC stream multiplexing vs HTTP/2 over TCP');

INSERT IGNORE INTO `notifications` (`id`, `user_id`, `title`, `message`, `type`, `action_url`, `is_read`) VALUES
  (1, 2, 'Welcome to Netprotocol Explorer Pro', 'Start exploring OSI layers, protocol handshakes, and certification quizzes.', 'success', '/protocols', 0),
  (2, 1, 'Platform Foundation Initialized', 'Database schema, RBAC roles, and core protocol curriculum are live.', 'info', '/admin', 0);

INSERT IGNORE INTO `schema_migrations` (`migration`, `batch`) VALUES
  ('001_initial_schema.sql', 1),
  ('002_seed_core_data.sql', 1);
