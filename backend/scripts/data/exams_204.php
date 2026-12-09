<?php

declare(strict_types=1);

/**
 * Generates EXACTLY 204 unique exam scenarios:
 *   - 72 Application scenarios
 *   - 72 Core scenarios
 *   - 60 Security scenarios
 *
 * Every scenario has:
 *   question_text (unique), 4 options, correct_index (0..3), explanation, difficulty, topic, protocol_slug
 */

$q = static function (
    string $categorySlug,
    string $protocolSlug,
    string $topic,
    string $difficulty,
    string $questionText,
    array $options,
    int $correctIndex,
    string $explanation
): array {
    return [
        'category_slug' => $categorySlug,
        'protocol_slug' => $protocolSlug,
        'topic' => $topic,
        'difficulty' => $difficulty,
        'question_text' => $questionText,
        'options' => $options,
        'correct_index' => $correctIndex,
        'explanation' => $explanation,
    ];
};

$scenarios = [];

// ============================================================================
// 1. APPLICATION SCENARIOS (72 unique questions)
// ============================================================================
$appProtocols = [
    ['http', 'HTTP', '80', 'RFC 9110', 'Beginner', 'stateless web request-response communication'],
    ['https', 'HTTPS', '443', 'RFC 9110/8446', 'Beginner', 'TLS-encrypted web communication'],
    ['websocket', 'WebSocket', '80/443', 'RFC 6455', 'Intermediate', 'full-duplex real-time browser messaging'],
    ['webrtc', 'WebRTC', 'Dynamic UDP', 'RFC 8825', 'Advanced', 'peer-to-peer real-time audio, video, and data channels'],
    ['sip', 'SIP', '5060/5061', 'RFC 3261', 'Intermediate', 'VoIP multimedia call signaling'],
    ['rtsp', 'RTSP', '554', 'RFC 7826', 'Intermediate', 'remote media playback control (PLAY/PAUSE/TEARDOWN)'],
    ['rtmp', 'RTMP', '1935', 'RTMP Spec', 'Intermediate', 'live encoder video ingest over persistent TCP'],
    ['smtp', 'SMTP', '25/587', 'RFC 5321', 'Beginner', 'outbound email submission and server relay'],
    ['pop3', 'POP3', '110/995', 'RFC 1939', 'Beginner', 'single-device download-and-delete email retrieval'],
    ['imap', 'IMAP', '143/993', 'RFC 9051', 'Beginner', 'multi-device synchronized folder email access'],
    ['ftp', 'FTP', '21/20', 'RFC 959', 'Beginner', 'dual-channel file transfer over control and data sockets'],
    ['smb', 'SMB', '445', 'MS-SMB2', 'Intermediate', 'authenticated LAN file and printer sharing'],
    ['http-proxy', 'HTTP Proxy', '3128/8080', 'RFC 9110', 'Intermediate', 'client-side outbound web forwarding and CONNECT tunneling'],
    ['reverse-proxy', 'Reverse Proxy', '80/443', 'Proxy Pattern', 'Intermediate', 'edge TLS termination and backend load balancing'],
    ['captive-portal', 'Captive Portal', '80/443', 'RFC 8910', 'Beginner', 'guest Wi-Fi onboarding and access gating'],
    ['ntp', 'NTP', '123', 'RFC 5905', 'Beginner', 'network clock synchronization across strata'],
    ['modbus', 'Modbus TCP', '502', 'Modbus v1.1b3', 'Intermediate', 'industrial PLC coil and register control'],
    ['dns', 'DNS', '53', 'RFC 1035', 'Beginner', 'hierarchical domain name to IP resolution'],
];

// 18 protocols x 4 distinct scenario angles = 72 Application Scenarios!
foreach ($appProtocols as [$slug, $label, $port, $rfc, $diff, $purpose]) {
    // Angle 1: Port & Specification Identification
    $scenarios[] = $q(
        'application-scenarios',
        $slug,
        "{$label} Ports & Specs",
        $diff,
        "In an application deployment checklist, which default port (or port pair) is standardized for {$label} ({$rfc})?",
        [
            "Port {$port}",
            'Port 179 (BGP Control)',
            'Port 51820 (WireGuard Tunnel)',
            'Port 67/68 (DHCP Lease)',
        ],
        0,
        "{$label} uses {$port} per {$rfc} for {$purpose}."
    );

    // Angle 2: Purpose / Architecture Selection
    $scenarios[] = $q(
        'application-scenarios',
        $slug,
        "{$label} Architecture",
        $diff,
        "A systems architect needs a protocol specifically suited for {$purpose}. Which technology directly satisfies this requirement?",
        [
            'ICMP',
            $label,
            'IGMP',
            'PPPoE',
        ],
        1,
        "{$label} is designed specifically for {$purpose}."
    );
}

// Remaining 36 curated Application scenarios (HTTP verbs/codes, APIs, WebSockets, Email, Proxies, WebRTC)
$appSpecific = [
    $q('application-scenarios', 'http', 'HTTP Methods', 'Beginner', 'Which HTTP request method is both safe (read-only) and idempotent according to RFC 9110?', ['POST', 'GET', 'PATCH', 'CONNECT'], 1, 'GET retrieves a representation without side effects, making it both safe and idempotent.'),
    $q('application-scenarios', 'http', 'HTTP Status Codes', 'Beginner', 'Which HTTP status code indicates a newly created resource after a successful POST request?', ['200 OK', '201 Created', '204 No Content', '304 Not Modified'], 1, 'HTTP 201 Created confirms that the request succeeded and created a new resource.'),
    $q('application-scenarios', 'http', 'HTTP Caching', 'Intermediate', 'When a client sends an If-None-Match header matching the server current ETag, which status code saves bandwidth?', ['301 Moved Permanently', '304 Not Modified', '409 Conflict', '412 Precondition Failed'], 1, '304 Not Modified tells the client to reuse its cached body without re-transmitting the payload.'),
    $q('application-scenarios', 'http', 'HTTP/2 Framing', 'Intermediate', 'What major HTTP/1.1 limitation does HTTP/2 binary stream multiplexing solve over a single TCP connection?', ['Eliminating IP routing tables', 'Removing application-layer head-of-line request blocking', 'Replacing TLS certificates', 'Bypassing DNS resolution'], 1, 'HTTP/2 interleaves multiple concurrent request/response streams over one TCP socket.'),
    $q('application-scenarios', 'https', 'HTTPS Redirects', 'Beginner', 'Which HTTP status code preserves the original HTTP method (e.g. POST stays POST) when redirecting HTTP to HTTPS?', ['301 Moved Permanently', '302 Found', '308 Permanent Redirect', '304 Not Modified'], 2, '308 Permanent Redirect (and 307) strictly forbids changing POST to GET during redirection.'),
    $q('application-scenarios', 'websocket', 'WebSocket Handshake', 'Intermediate', 'Which HTTP status code confirms a successful upgrade from HTTP/1.1 to a persistent WebSocket channel?', ['100 Continue', '101 Switching Protocols', '200 OK', '202 Accepted'], 1, 'HTTP 101 Switching Protocols confirms the server accepted the Upgrade: websocket handshake.'),
    $q('application-scenarios', 'websocket', 'WebSocket Heartbeats', 'Intermediate', 'Which WebSocket frame opcodes are designed to verify connection liveness through NAT gateways and proxies?', ['TEXT (0x1) and BINARY (0x2)', 'PING (0x9) and PONG (0xA)', 'SYN and ACK', 'EHLO and NOOP'], 1, 'RFC 6455 defines Ping (0x9) and Pong (0xA) control frames for keepalive health checks.'),
    $q('application-scenarios', 'webrtc', 'WebRTC NAT Traversal', 'Advanced', 'In WebRTC, what is the role of a TURN server when two peers sit behind symmetric NAT firewalls?', ['It caches static HTML pages', 'It acts as an authenticated media relay when direct P2P fails', 'It assigns IPv4 DHCP leases', 'It signs X.509 certificates'], 1, 'TURN relays encrypted media packets when ICE direct and STUN-assisted paths fail.'),
    $q('application-scenarios', 'webrtc', 'WebRTC Signaling', 'Intermediate', 'Which payload format does WebRTC exchange during signaling to describe audio/video codecs and media lines?', ['WSDL', 'SDP (Session Description Protocol)', 'MIB-II', 'YAML OpenAPI'], 1, 'Peers exchange SDP offers and answers over a signaling channel before media flows.'),
    $q('application-scenarios', 'sip', 'SIP Dialogs', 'Intermediate', 'In a SIP VoIP call setup, which message confirms that the caller received the callee 200 OK answer?', ['INVITE', '180 Ringing', 'ACK', 'BYE'], 2, 'SIP uses an INVITE -> 200 OK -> ACK three-way handshake to start the media session.'),
    $q('application-scenarios', 'sip', 'SIP vs Media', 'Beginner', 'Once a SIP call is answered, which protocol actually transports the real-time voice audio frames?', ['RTP / SRTP', 'SMTP', 'SNMP', 'POP3'], 0, 'SIP handles call signaling while RTP/SRTP carries the real-time audio/video packets.'),
    $q('application-scenarios', 'rtsp', 'RTSP Methods', 'Intermediate', 'Which RTSP method asks an IP camera or media server to begin transmitting RTP media streams?', ['DESCRIBE', 'SETUP', 'PLAY', 'OPTIONS'], 2, 'DESCRIBE retrieves SDP, SETUP allocates transport ports, and PLAY starts RTP streaming.'),
    $q('application-scenarios', 'rtmp', 'RTMP Ingest', 'Intermediate', 'Why do live streamers configure OBS Studio to send rtmps:// rather than rtmp://?', ['RTMPS adds UDP multicast', 'RTMPS wraps RTMP in TLS to protect stream keys and media', 'RTMPS reduces video resolution automatically', 'RTMPS removes TCP handshakes'], 1, 'RTMPS encrypts the RTMP session inside TLS so stream keys cannot be sniffed.'),
    $q('application-scenarios', 'smtp', 'SMTP Submission', 'Beginner', 'Why is TCP port 587 preferred over port 25 for user email clients submitting outbound messages?', ['Port 587 skips DNS MX lookups', 'Port 587 is dedicated to authenticated MSA submission with STARTTLS', 'Port 587 uses UDP for faster delivery', 'Port 587 disables DKIM'], 1, 'RFC 6409 designates port 587 for authenticated Message Submission Agents, while ISPs block port 25.'),
    $q('application-scenarios', 'smtp', 'Email Routing', 'Beginner', 'Which DNS record type does an outbound SMTP server query to discover the recipient domain mail exchangers?', ['CNAME', 'PTR', 'MX', 'SRV'], 2, 'MX (Mail Exchanger) records specify priority-ordered mail servers for a domain.'),
    $q('application-scenarios', 'imap', 'IMAP Synchronization', 'Beginner', 'Which IMAP capability allows a mail server to notify a connected client immediately when a new email arrives?', ['IDLE', 'STAT', 'PASV', 'RETR'], 0, 'IMAP IDLE keeps a session open for instant push updates without constant polling.'),
    $q('application-scenarios', 'pop3', 'POP3 Behavior', 'Beginner', 'What happens by default in classic POP3 after a client issues RETR and DELE followed by QUIT?', ['Messages sync across 5 devices', 'Server deletes the downloaded messages from the mailbox drop', 'Server converts emails to PDF', 'Server forwards mail via BGP'], 1, 'Classic POP3 downloads emails locally and deletes them from the server on QUIT.'),
    $q('application-scenarios', 'ftp', 'FTP Modes', 'Intermediate', 'Why does Passive FTP (PASV) work better through client-side NAT firewalls than Active FTP?', ['Passive FTP uses UDP port 53', 'In Passive mode the client initiates both control and data TCP connections', 'Passive mode disables authentication', 'Passive mode uses ICMP'], 1, 'Active FTP requires the server to connect inward to a client port, which client NAT/firewalls block.'),
    $q('application-scenarios', 'smb', 'SMB Shares', 'Intermediate', 'Which SMB protocol phase mounts a specific shared folder path such as \\\\fileserver\\engineering?', ['NEGOTIATE', 'SESSION_SETUP', 'TREE_CONNECT', 'LOCK'], 2, 'TREE_CONNECT attaches the authenticated session to a named UNC share (TreeId).'),
    $q('application-scenarios', 'http-proxy', 'HTTP CONNECT', 'Intermediate', 'Which HTTP method does a browser send to a forward HTTP proxy to tunnel an encrypted HTTPS session?', ['FORWARD', 'TUNNEL', 'CONNECT', 'UPGRADE'], 2, 'HTTP CONNECT asks the proxy to open a raw TCP pipe to destination:443 for end-to-end TLS.'),
    $q('application-scenarios', 'reverse-proxy', 'Reverse Proxy Headers', 'Intermediate', 'Which standard RFC 7239 / de-facto header informs an origin PHP server of the client original IP behind a reverse proxy?', ['User-Agent', 'X-Forwarded-For', 'Content-Disposition', 'Accept-Encoding'], 1, 'Reverse proxies append the client IP to X-Forwarded-For (or Forwarded) when proxying requests.'),
    $q('application-scenarios', 'reverse-proxy', 'Load Balancing', 'Beginner', 'Which reverse proxy benefit removes TLS decryption CPU load from individual backend application workers?', ['TLS Termination at the Edge', 'ARP Spoofing', 'Port Knocking', 'DNS Zone Transfer'], 0, 'TLS termination handles certificate keys and crypto at the reverse proxy before forwarding internally.'),
    $q('application-scenarios', 'captive-portal', 'Captive Portal Detection', 'Intermediate', 'How does RFC 8910 cleanly advertise a captive portal login URL to connecting smartphones without HTTP hijacking?', ['ICMP Redirect', 'DHCP Option 114 / IPv6 RA Captive-Portal Option', 'BGP Community', 'SNMP Trap'], 1, 'DHCP Option 114 provides the RFC 8908 JSON portal API URL directly during IP assignment.'),
    $q('application-scenarios', 'ntp', 'NTP Offset Math', 'Intermediate', 'Why does NTP exchange four timestamps (T1, T2, T3, T4) instead of a single server time string?', ['To encrypt the UDP packet', 'To measure and subtract network round-trip propagation delay', 'To negotiate TCP window scaling', 'To assign a Stratum 0 GPS ID'], 1, 'Four timestamps let the client estimate one-way transit delay and synchronize accurately.'),
    $q('application-scenarios', 'modbus', 'Modbus Function Codes', 'Intermediate', 'In Modbus TCP, what does Function Code 0x03 perform on a target PLC Unit ID?', ['Write Single Coil', 'Read Holding Registers', 'Reset TCP Connection', 'Authenticate TLS Client'], 1, 'Function Code 0x03 reads contiguous 16-bit holding registers from the industrial controller.'),
    $q('application-scenarios', 'http', 'REST API Design', 'Beginner', 'Which REST architectural constraint forbids the server from relying on hidden session state across independent stateless calls?', ['Layered System', 'Statelessness', 'Code on Demand', 'Uniform Caching'], 1, 'Statelessness requires every REST request to contain all context needed to process it.'),
    $q('application-scenarios', 'http', 'API Technologies', 'Intermediate', 'Which API technology uses a strongly typed SDL schema so mobile clients request only needed fields in one query?', ['SOAP', 'GraphQL', 'XML-RPC', 'FTP'], 1, 'GraphQL allows declarative field selection, preventing over-fetching and under-fetching.'),
    $q('application-scenarios', 'http', 'API Technologies', 'Intermediate', 'Which API framework multiplexes binary Protocol Buffer messages over HTTP/2 streams?', ['gRPC', 'JSON-RPC', 'XML-RPC', 'Webhooks'], 0, 'gRPC uses Protocol Buffers over HTTP/2 for compact, strongly typed, streaming RPCs.'),
    $q('application-scenarios', 'http', 'API Technologies', 'Beginner', 'Which standard pushes unidirectional live UTF-8 events from server to browser with automatic EventSource reconnection?', ['Webhooks', 'Server-Sent Events (SSE)', 'SOAP', 'SMTP'], 1, 'SSE uses text/event-stream over HTTP GET with built-in Last-Event-ID reconnection.'),
    $q('application-scenarios', 'http', 'OpenAPI', 'Beginner', 'What is the primary purpose of an OpenAPI (Swagger) 3.x YAML/JSON document?', ['Encrypting database columns', 'Defining a machine-readable contract for REST endpoints, schemas, and auth', 'Assigning MAC addresses', 'Replacing TCP congestion control'], 1, 'OpenAPI standardizes REST API documentation, validation, and SDK generation.'),
    $q('application-scenarios', 'http', 'Webhooks', 'Intermediate', 'Why should a webhook consumer endpoint return 200/202 quickly and queue heavy processing asynchronously?', ['HTTP forbids responses larger than 10 bytes', 'Slow responses trigger producer timeouts and duplicate retry storms', 'Webhooks run over UDP', 'Browsers close TCP after 1ms'], 1, 'Webhook providers enforce short timeouts and retry deliveries if acknowledgment is delayed.'),
    $q('application-scenarios', 'http', 'JSON-RPC', 'Intermediate', 'In JSON-RPC 2.0, how does a client correlate responses when multiple RPC calls are sent in a batch?', ['By TCP sequence number', 'By the matching "id" field in request and response', 'By HTTP ETag', 'By DNS Transaction ID'], 1, 'Each JSON-RPC request carries an id echoed verbatim in its matching response object.'),
    $q('application-scenarios', 'dns', 'DNS Caching', 'Beginner', 'Which DNS field controls how many seconds recursive resolvers may cache a resource record before re-querying?', ['TTL (Time to Live)', 'MTU', 'MSS', 'TTL Hop Limit'], 0, 'The DNS record TTL specifies cache freshness duration in seconds.'),
    $q('application-scenarios', 'dns', 'DNS Record Types', 'Beginner', 'Which DNS record aliases one hostname (e.g. www.example.com) to another canonical domain name?', ['A', 'AAAA', 'CNAME', 'PTR'], 2, 'CNAME (Canonical Name) points a subdomain alias to another domain name.'),
    $q('application-scenarios', 'http', 'CORS Preflight', 'Intermediate', 'Why does a browser send an HTTP OPTIONS preflight before a cross-origin PUT with Content-Type: application/json?', ['To compress images', 'To ask the target origin if the cross-site method and custom headers are permitted', 'To upgrade HTTP to QUIC', 'To query DNSSEC'], 1, 'Browsers use CORS preflight OPTIONS checks to verify Access-Control-Allow-Methods/Headers.'),
    $q('application-scenarios', 'http', 'HTTP Content Negotiation', 'Beginner', 'Which HTTP request header tells the PHP API that the React client expects a JSON response payload?', ['Accept: application/json', 'Content-Length: 0', 'Host: localhost', 'Connection: close'], 0, 'The Accept header communicates preferred response media types during content negotiation.'),
];

foreach ($appSpecific as $item) {
    $scenarios[] = $item;
}

// ============================================================================
// 2. CORE SCENARIOS (72 unique questions)
// ============================================================================
$coreProtocols = [
    ['tcp', 'TCP', 'Transport', 'RFC 9293', 'Beginner', 'reliable ordered byte-stream delivery'],
    ['udp', 'UDP', 'Transport', 'RFC 768', 'Beginner', 'minimal-overhead stateless datagram transport'],
    ['quic', 'QUIC', 'Transport', 'RFC 9000', 'Advanced', 'encrypted multiplexed UDP transport with connection migration'],
    ['ip', 'IPv4', 'Network', 'RFC 791', 'Beginner', '32-bit logical addressing and best-effort packet routing'],
    ['ipv6', 'IPv6', 'Network', 'RFC 8200', 'Intermediate', '128-bit addressing with SLAAC and fixed 40B header'],
    ['bgp', 'BGP-4', 'Application (Control Plane)', 'RFC 4271', 'Advanced', 'inter-AS path-vector routing across the internet'],
    ['icmp', 'ICMP', 'Network', 'RFC 792', 'Beginner', 'network reachability diagnostics and error signaling'],
    ['igmp', 'IGMP', 'Network', 'RFC 3376', 'Intermediate', 'IPv4 host-to-router multicast group membership'],
    ['dhcp', 'DHCP', 'Application', 'RFC 2131', 'Beginner', 'dynamic IPv4 address, mask, and gateway leasing'],
    ['ethernet', 'Ethernet (802.3)', 'Data Link', 'IEEE 802.3', 'Beginner', 'MAC-addressed wired Layer 2 frame switching'],
    ['pppoe', 'PPPoE', 'Data Link', 'RFC 2516', 'Intermediate', 'broadband subscriber PPP encapsulation over Ethernet'],
    ['wi-fi', 'Wi-Fi (802.11)', 'Data Link', 'IEEE 802.11', 'Beginner', 'wireless LAN framing using CSMA/CA airtime sharing'],
];

// 12 core protocols x 3 angles = 36 questions
foreach ($coreProtocols as [$slug, $label, $osi, $rfc, $diff, $role]) {
    $scenarios[] = $q(
        'core-scenarios',
        $slug,
        "{$label} Layering",
        $diff,
        "At which primary OSI model layer does {$label} ({$rfc}) operate to provide {$role}?",
        [
            "{$osi} Layer",
            'Physical Layer Only',
            'Presentation Layer Only',
            'Session Layer Only',
        ],
        0,
        "{$label} operates primarily at the {$osi} Layer ({$rfc})."
    );

    $scenarios[] = $q(
        'core-scenarios',
        $slug,
        "{$label} Core Function",
        $diff,
        "Which core networking function accurately describes {$label}?",
        [
            "Encrypting browser localStorage cookies",
            ucfirst($role),
            'Compiling React JSX templates',
            'Signing SQLite database files',
        ],
        1,
        "{$label} provides {$role}."
    );

    $scenarios[] = $q(
        'core-scenarios',
        $slug,
        "{$label} Operations",
        $diff,
        "When troubleshooting {$label} ({$rfc}), which specification detail is fundamental to verify?",
        [
            "Its {$osi} behavior for {$role}",
            'Its SMTP DKIM signature selector',
            'Its GraphQL introspection schema',
            'Its HTML DOM shadow tree',
        ],
        0,
        "Understanding {$label} at the {$osi} Layer ({$rfc}) is essential for {$role}."
    );
}

// Remaining 36 curated Core Scenarios (TCP/UDP, IPv4/IPv6, Subnetting, CIDR, Routing, Switching, DHCP, QUIC)
$coreSpecific = [
    $q('core-scenarios', 'tcp', 'TCP 3-Way Handshake', 'Beginner', 'Which exact flag sequence establishes a standard TCP connection?', ['SYN -> SYN-ACK -> ACK', 'ACK -> SYN -> FIN', 'SYN -> RST -> ACK', 'FIN -> SYN-ACK -> PSH'], 0, 'Client sends SYN, server replies SYN-ACK, and client completes with ACK.'),
    $q('core-scenarios', 'tcp', 'TCP Teardown', 'Beginner', 'Why does a graceful TCP connection close typically require four segments (FIN, ACK, FIN, ACK)?', ['TCP is half-duplex only', 'Each direction of the full-duplex stream closes independently', 'UDP requires four retries', 'Routers must flush ARP tables'], 1, 'Because TCP is full-duplex, each endpoint independently closes its outbound stream with FIN/ACK.'),
    $q('core-scenarios', 'tcp', 'TCP Sliding Window', 'Intermediate', 'What happens if a TCP receiver advertises Window Size = 0 in an ACK segment?', ['The connection immediately sends RST', 'The sender pauses transmitting new payload until a window update arrives', 'The packet switches to UDP', 'TTL resets to 255'], 1, 'Zero-window flow control prevents overflowing the receiver socket buffer.'),
    $q('core-scenarios', 'tcp', 'TCP Header Size', 'Beginner', 'What is the minimum length of a standard TCP header without optional extensions?', ['8 bytes', '12 bytes', '20 bytes', '40 bytes'], 2, 'The fixed TCP header is 20 bytes (Data Offset = 5 x 32-bit words).'),
    $q('core-scenarios', 'udp', 'UDP Header Size', 'Beginner', 'How many bytes does a standard UDP header occupy?', ['8 bytes', '16 bytes', '20 bytes', '40 bytes'], 0, 'UDP has a compact 8-byte header: Source Port, Dest Port, Length, and Checksum (2B each).'),
    $q('core-scenarios', 'udp', 'UDP vs TCP', 'Beginner', 'Which transport scenario is best served by UDP rather than TCP?', ['Uploading a 2 GB database backup', 'Interactive real-time VoIP audio where late packets are useless', 'Transferring SSH terminal commands', 'Serving MySQL transactions'], 1, 'Real-time voice prefers dropping stale frames over stalling playback for TCP retransmissions.'),
    $q('core-scenarios', 'quic', 'QUIC Stream Isolation', 'Intermediate', 'Why does losing a single UDP packet in HTTP/3 (QUIC) NOT stall unrelated HTTP/3 streams?', ['QUIC runs over Ethernet directly', 'QUIC multiplexes independent streams at transport level rather than one byte stream', 'QUIC disables encryption', 'QUIC uses ICMP redirects'], 1, 'Unlike TCP, QUIC delivers frames independently per Stream ID.'),
    $q('core-scenarios', 'quic', 'QUIC Connection Migration', 'Advanced', 'Which field enables a QUIC smartphone session to survive an IP change from Wi-Fi to 5G?', ['32-bit IPv4 Checksum', 'Connection ID (CID)', 'VLAN 802.1Q Tag', 'MAC OUI'], 1, 'QUIC tracks sessions by Connection ID rather than the client source IP/port tuple.'),
    $q('core-scenarios', 'ip', 'Subnetting /24', 'Beginner', 'How many usable host IPv4 addresses exist in a 192.168.10.0/24 subnet?', ['256', '254', '255', '128'], 1, '2^(32-24) - 2 = 254 usable host addresses (excluding .0 network and .255 broadcast).'),
    $q('core-scenarios', 'ip', 'Subnetting /26', 'Intermediate', 'What is the subnet mask corresponding to CIDR prefix /26?', ['255.255.255.128', '255.255.255.192', '255.255.255.224', '255.255.255.240'], 1, '/26 sets 2 bits in the fourth octet (128 + 64 = 192), yielding 62 usable hosts per subnet.'),
    $q('core-scenarios', 'ip', 'Subnetting /30', 'Intermediate', 'Why is a /30 IPv4 subnet traditionally allocated to point-to-point router WAN links?', ['It provides exactly 2 usable host IPs (plus network & broadcast)', 'It supports 62 hosts', 'It disables TTL decrements', 'It is reserved for loopback'], 0, '2^2 - 2 = 2 usable host addresses, ideal for two directly connected router interfaces.'),
    $q('core-scenarios', 'ip', 'Private IPv4 RFC 1918', 'Beginner', 'Which IPv4 block is a valid RFC 1918 private address range?', ['172.16.0.0/12 (172.16.0.0 - 172.31.255.255)', '172.0.0.0/8', '192.0.2.0/24', '169.254.0.0/16'], 0, 'RFC 1918 defines 10.0.0.0/8, 172.16.0.0/12, and 192.168.0.0/16; 169.254.0.0/16 is APIPA link-local.'),
    $q('core-scenarios', 'ip', 'Default Gateway Routing', 'Beginner', 'How does a host decide whether to ARP for the destination directly vs sending the frame to its Default Gateway?', ['It checks the TCP port number', 'It applies its subnet mask to compare source and destination network prefixes', 'It queries DNS PTR first', 'It checks HTTP Host header'], 1, 'If destination & mask equals source & mask, it is local (ARP); otherwise the frame goes to the gateway MAC.'),
    $q('core-scenarios', 'ip', 'Longest Prefix Match', 'Intermediate', 'A router has routes for 10.1.0.0/16 and 10.1.4.0/24. Which route wins for packet destination 10.1.4.25?', ['10.1.0.0/16', '10.1.4.0/24', 'Whichever arrived first via BGP', 'Default 0.0.0.0/0'], 1, 'IP routers always select the most specific matching route (Longest Prefix Match: /24 beats /16).'),
    $q('core-scenarios', 'ipv6', 'IPv6 Address Size', 'Beginner', 'How many bits long is an IPv6 address?', ['32 bits', '64 bits', '128 bits', '256 bits'], 2, 'IPv6 addresses are 128 bits represented as eight 16-bit hexadecimal groups.'),
    $q('core-scenarios', 'ipv6', 'IPv6 Compression', 'Intermediate', 'Which compressed form is valid for 2001:0db8:0000:0000:0000:0000:0000:0001?', ['2001:db8::1', '2001:db8::0::1', '2001:0db8:::', '2001:db8:1'], 0, 'Leading zeros in each group are omitted and :: replaces one contiguous run of all-zero groups.'),
    $q('core-scenarios', 'ipv6', 'IPv6 Link-Local', 'Intermediate', 'Which prefix identifies IPv6 link-local unicast addresses automatically present on interfaces?', ['fc00::/7', 'fe80::/10', 'ff00::/8', '2001:db8::/32'], 1, 'fe80::/10 is reserved for link-local addresses; ff00::/8 is multicast and fc00::/7 is ULA.'),
    $q('core-scenarios', 'ipv6', 'IPv6 SLAAC', 'Intermediate', 'In IPv6 Stateless Address Autoconfiguration (SLAAC), how does a host learn its /64 network prefix and default router?', ['DHCPv4 Broadcast', 'ICMPv6 Router Advertisement (RA)', 'BGP OPEN', 'ARP Reply'], 1, 'Routers periodically emit (or reply to RS with) ICMPv6 Router Advertisements containing prefix info.'),
    $q('core-scenarios', 'bgp', 'BGP Peering Types', 'Intermediate', 'What distinguishes an eBGP session from an iBGP session?', ['eBGP runs between different Autonomous Systems; iBGP peers within the same AS', 'eBGP uses UDP 179', 'iBGP encrypts with WireGuard automatically', 'eBGP only routes IPv6'], 0, 'External BGP peers connect distinct ASNs; Internal BGP distributes routes inside one ASN.'),
    $q('core-scenarios', 'bgp', 'BGP Loop Prevention', 'Intermediate', 'How does eBGP prevent routing loops across Autonomous Systems?', ['Using a 15-hop RIP counter', 'Dropping routes whose AS_PATH already contains the local ASN', 'Running Spanning Tree BPDU', 'Decreasing IPv4 TTL in BGP UPDATE'], 1, 'A BGP router discards any UPDATE containing its own AS number in AS_PATH.'),
    $q('core-scenarios', 'icmp', 'Traceroute Mechanism', 'Intermediate', 'How does classic UDP/ICMP traceroute discover each intermediate router hop toward a destination?', ['By sending packets with incrementing TTL values starting at 1', 'By querying BGP looking glasses', 'By scanning TCP port 179', 'By sending ARP broadcasts across the WAN'], 0, 'Each router decrements TTL to 0 and replies with ICMP Time Exceeded (Type 11), revealing its IP.'),
    $q('core-scenarios', 'icmp', 'ICMP Types', 'Beginner', 'Which ICMP Type and Code correspond to Echo Request and Echo Reply used by ping?', ['Type 8 Request / Type 0 Reply', 'Type 11 Request / Type 3 Reply', 'Type 5 Request / Type 4 Reply', 'Type 1 Request / Type 2 Reply'], 0, 'Ping sends ICMP Type 8 (Echo Request) and expects Type 0 (Echo Reply).'),
    $q('core-scenarios', 'igmp', 'IPv4 Multicast Range', 'Beginner', 'Which IPv4 address block is reserved for multicast groups managed by IGMP?', ['127.0.0.0/8', '192.168.0.0/16', '224.0.0.0/4 (224.0.0.0 - 239.255.255.255)', '240.0.0.0/4'], 2, 'Class D (224.0.0.0 through 239.255.255.255) is reserved for IPv4 multicast.'),
    $q('core-scenarios', 'dhcp', 'DHCP DORA', 'Beginner', 'In the DHCP DORA flow, which message does the client send to accept a specific server offered IP address?', ['DHCPDISCOVER', 'DHCPOFFER', 'DHCPREQUEST', 'DHCPACK'], 2, 'Discover -> Offer -> Request -> Acknowledge: the client broadcasts DHCPREQUEST naming the chosen offer.'),
    $q('core-scenarios', 'dhcp', 'DHCP Relay', 'Intermediate', 'Why do enterprise routed VLANs configure an IP Helper / DHCP Relay agent on the Layer 3 gateway?', ['To convert UDP to TCP', 'Because DHCPDISCOVER broadcasts do not cross Layer 3 router boundaries', 'To assign static MAC addresses', 'To encrypt DNS queries'], 1, 'A DHCP Relay unicasts client broadcasts across subnets to the centralized DHCP server.'),
    $q('core-scenarios', 'ethernet', 'Switch MAC Learning', 'Beginner', 'How does an Ethernet switch populate its MAC address (CAM) table dynamically?', ['By inspecting the Source MAC address of incoming frames', 'By querying DNS PTR records', 'By reading TCP destination ports', 'By probing ICMP echo'], 0, 'Switches record the incoming port and Source MAC of every received frame.'),
    $q('core-scenarios', 'ethernet', 'ARP Purpose', 'Beginner', 'What does ARP (Address Resolution Protocol) resolve on an IPv4 Ethernet LAN?', ['Domain name to IPv4 address', 'Known IPv4 address to 48-bit Ethernet MAC address', 'TCP port to process PID', 'ASN to BGP prefix'], 1, 'ARP broadcasts "Who has IP X?" to obtain the target host Layer 2 MAC address.'),
    $q('core-scenarios', 'ethernet', '802.1Q VLAN Tagging', 'Intermediate', 'How many bytes does an IEEE 802.1Q VLAN tag add to an Ethernet frame header?', ['2 bytes', '4 bytes (TPID + TCI with 12-bit VID)', '8 bytes', '20 bytes'], 1, 'An 802.1Q tag inserts 4 bytes containing a 12-bit VLAN ID (supporting up to 4094 usable VLANs).'),
    $q('core-scenarios', 'pppoe', 'PPPoE Stages', 'Intermediate', 'Which two distinct phases make up a PPPoE broadband connection?', ['Discovery (PADI/PADO/PADR/PADS) and PPP Session', 'DORA and SYN-ACK', 'IKE_SA_INIT and ESP', 'INVITE and BYE'], 0, 'PPPoE first runs Discovery (EtherType 0x8863) to assign a Session ID, then Session (0x8864).'),
    $q('core-scenarios', 'pppoe', 'PPPoE MTU', 'Intermediate', 'When a user behind PPPoE (MTU 1492) cannot load certain websites despite ping working, what is the classic fix?', ['Disable IPv4 checksums', 'Clamp TCP MSS to 1452 bytes so packets avoid blocked PMTUD', 'Switch Ethernet to Half-Duplex', 'Remove default gateway'], 1, 'Clamping TCP MSS to 1452 ensures 1452 + 20(TCP) + 20(IP) = 1492 bytes fits inside PPPoE.'),
    $q('core-scenarios', 'wi-fi', 'Wi-Fi Frequencies', 'Beginner', 'Which three 2.4 GHz channels are non-overlapping in North America for 20 MHz 802.11 deployments?', ['Channels 1, 2, 3', 'Channels 1, 6, 11', 'Channels 3, 7, 10', 'Channels 5, 8, 12'], 1, 'Channels 1, 6, and 11 are spaced 25 MHz apart, avoiding adjacent-channel interference.'),
    $q('core-scenarios', 'wi-fi', 'Wi-Fi CSMA/CA', 'Intermediate', 'What mechanism does 802.11 Wi-Fi optionally use to mitigate the Hidden Node Problem?', ['CSMA/CD Collision Jam', 'RTS / CTS (Request to Send / Clear to Send)', 'BGP AS_PATH', 'TCP Slow Start'], 1, 'RTS/CTS reserves the wireless medium around the AP so distant hidden stations hold off transmitting.'),
    $q('core-scenarios', 'ip', 'Binary/Hex Conversion', 'Beginner', 'What is the decimal value of the hexadecimal byte 0xC0 (commonly seen in 192.168.x.x)?', ['168', '192', '224', '255'], 1, '0xC0 = (12 x 16) + 0 = 192.'),
    $q('core-scenarios', 'ip', 'Loopback Range', 'Beginner', 'Which IPv4 subnet is reserved by RFC 1122 strictly for host loopback communication?', ['10.0.0.0/8', '127.0.0.0/8', '169.254.0.0/16', '224.0.0.0/4'], 1, '127.0.0.0/8 (most commonly 127.0.0.1) loops traffic internally within the host IP stack.'),
    $q('core-scenarios', 'ethernet', 'MAC Unicast vs Multicast', 'Intermediate', 'How do you identify a multicast/broadcast Ethernet MAC address from its very first byte?', ['The least significant bit (I/G bit) of the first octet is 1', 'The last byte is 0x00', 'It always starts with 00:50:56', 'It contains only digits'], 0, 'If the least significant bit of the first byte is 1 (odd first octet), it is multicast/broadcast.'),
    $q('core-scenarios', 'tcp', 'Port Ranges', 'Beginner', 'Which TCP/UDP port range is designated by IANA as Well-Known Ports?', ['0 - 1023', '1024 - 49151', '49152 - 65535', '8000 - 9000'], 0, '0–1023 are Well-Known Ports; 1024–49151 are Registered; 49152–65535 are Dynamic/Ephemeral.'),
];

foreach ($coreSpecific as $item) {
    $scenarios[] = $item;
}

// ============================================================================
// 3. SECURITY SCENARIOS (60 unique questions)
// ============================================================================
$securityProtocols = [
    ['tls-ssl', 'TLS 1.3', 'Intermediate', '1-RTT AEAD transport encryption and PKI authentication'],
    ['ssh', 'SSH', 'Intermediate', 'encrypted remote shell, SFTP, and Ed25519 key auth'],
    ['wireguard', 'WireGuard', 'Intermediate', 'Noise_IK ChaCha20-Poly1305 cryptokey-routed VPN'],
    ['ipsec', 'IPsec', 'Advanced', 'IKEv2 and ESP Layer 3 site-to-site VPN security'],
    ['wpa3', 'WPA3', 'Intermediate', 'SAE zero-knowledge Wi-Fi authentication and PMF'],
    ['radius', 'RADIUS', 'Intermediate', 'centralized 802.1X AAA authentication and RadSec'],
    ['dnssec', 'DNSSEC', 'Advanced', 'cryptographic RRSIG/DS DNS record integrity'],
    ['doh', 'DoH', 'Intermediate', 'HTTPS-tunneled privacy-preserving DNS resolution'],
    ['socks5', 'SOCKS5', 'Intermediate', 'authenticated Layer 5 TCP/UDP proxy tunneling'],
    ['https', 'HTTPS', 'Beginner', 'HSTS-enforced encrypted web transport'],
];

// 10 security protocols x 3 angles = 30 questions
foreach ($securityProtocols as [$slug, $label, $diff, $role]) {
    $scenarios[] = $q(
        'security-scenarios',
        $slug,
        "{$label} Security",
        $diff,
        "What primary security guarantee does {$label} provide in production networks?",
        [
            ucfirst($role),
            'Automatic SQL injection sanitization inside MySQL',
            'Bypassing firewall ACLs without logging',
            'Disabling all password hashing',
        ],
        0,
        "{$label} delivers {$role}."
    );

    $scenarios[] = $q(
        'security-scenarios',
        $slug,
        "{$label} Hardening",
        $diff,
        "Which hardening step directly strengthens a {$label} deployment against real-world attacks?",
        [
            'Exposing debug credentials in client JavaScript',
            "Enforcing modern cryptographic suites and validating peer/certificate identities for {$label}",
            'Enabling legacy MD5/RC4 fallback compatibility',
            'Opening UDP/TCP management ports to 0.0.0.0/0 without auth',
        ],
        1,
        "Hardening {$label} requires modern cryptographic suites, strict identity verification, and minimal attack surface."
    );

    $scenarios[] = $q(
        'security-scenarios',
        $slug,
        "{$label} Threat Model",
        $diff,
        "Which mistake undermines the security model of {$label}?",
        [
            'Using strong 256-bit keys',
            'Disabling peer identity/certificate verification or leaving weak legacy algorithms enabled',
            'Rotating keys on schedule',
            'Logging failed authentication attempts',
        ],
        1,
        "Skipping identity/certificate verification or allowing weak legacy ciphers breaks {$label} guarantees."
    );
}

// Remaining 30 curated Security Scenarios (Firewalls, IDS/IPS, PKI, Crypto, Hashing, SQLi, XSS, CSRF, SSRF, Auth)
$secSpecific = [
    $q('security-scenarios', 'tls-ssl', 'TLS 1.3 Handshake', 'Intermediate', 'Why does TLS 1.3 remove static RSA key exchange in favor of ephemeral ECDHE?', ['Static RSA lacks Perfect Forward Secrecy if the server key leaks later', 'ECDHE is unencrypted', 'RSA only works on UDP', 'ECDHE skips certificates'], 0, 'Ephemeral Diffie-Hellman (ECDHE) gives every session unique forward-secret keys.'),
    $q('security-scenarios', 'tls-ssl', 'PKI Trust Chain', 'Beginner', 'How does a browser validate an HTTPS server X.509 leaf certificate?', ['By pinging the domain owner', 'By verifying signatures up through intermediate CAs to a trusted root CA in the OS/browser store', 'By hashing the HTML page', 'By checking HTTP User-Agent'], 1, 'PKI relies on cryptographic signature chaining from leaf cert -> intermediate CA -> trusted root CA.'),
    $q('security-scenarios', 'tls-ssl', 'TLS SAN Extension', 'Intermediate', 'Which X.509 certificate field do modern browsers actually check against the requested hostname?', ['Common Name (CN) only', 'Subject Alternative Name (SAN)', 'Organization Unit (OU)', 'Serial Number'], 1, 'RFC 2818/CA-Browser Forum mandates matching hostnames against SAN entries.'),
    $q('security-scenarios', 'https', 'HSTS Protection', 'Beginner', 'What attack does the Strict-Transport-Security (HSTS) response header prevent?', ['SQL Injection', 'SSL-stripping downgrade from HTTPS to plaintext HTTP', 'Buffer overflow', 'BGP hijacking'], 1, 'HSTS forces browsers to upgrade all future requests to HTTPS before leaving the client.'),
    $q('security-scenarios', 'ssh', 'SSH Hardening', 'Beginner', 'Which sshd_config setting eliminates automated SSH password brute-force attacks while allowing Ed25519 keys?', ['PermitRootLogin yes', 'PasswordAuthentication no', 'UseDNS yes', 'AllowTcpForwarding all'], 1, 'Disabling PasswordAuthentication forces asymmetric public-key authentication.'),
    $q('security-scenarios', 'wireguard', 'WireGuard Cryptography', 'Intermediate', 'Which symmetric authenticated cipher does WireGuard mandate exclusively for encrypting tunnel packets?', ['3DES-CBC', 'ChaCha20-Poly1305', 'RC4-MD5', 'AES-ECB'], 1, 'WireGuard fixes its cipher suite to ChaCha20-Poly1305 with Curve25519 and BLAKE2s.'),
    $q('security-scenarios', 'ipsec', 'IPsec Tunnel vs Transport', 'Intermediate', 'In IPsec, when must Tunnel Mode be used instead of Transport Mode?', ['Between two gateways routing traffic for internal private subnets', 'Only on localhost 127.0.0.1', 'Only for DNS queries', 'Never—Transport mode handles gateway NAT'], 0, 'Tunnel mode encapsulates the entire original IP packet inside a new outer IP header for gateway-to-gateway VPNs.'),
    $q('security-scenarios', 'ipsec', 'IPsec NAT Traversal', 'Intermediate', 'Why does IPsec encapsulate ESP packets inside UDP port 4500 when crossing NAT routers?', ['NAT modifies IP/port tuples and breaks raw ESP Protocol 50 packets lacking TCP/UDP ports', 'UDP 4500 compresses images', 'ESP cannot carry IPv4', 'IKE requires TCP'], 0, 'NAT-T wraps ESP in UDP 4500 so stateful NAT gateways can map port translations cleanly.'),
    $q('security-scenarios', 'wpa3', 'WPA3 PMF', 'Intermediate', 'Which attack is defeated by WPA3 mandatory Protected Management Frames (802.11w)?', ['SQL injection', 'Spoofed Wi-Fi deauthentication frame floods', 'ARP cache poisoning on wired Ethernet', 'SSRF'], 1, '802.11w cryptographically signs/protects deauth and disassoc management frames.'),
    $q('security-scenarios', 'radius', 'RADIUS Security', 'Intermediate', 'Why are organizations migrating from legacy UDP port 1812 RADIUS to RadSec (TCP 2083)?', ['RadSec wraps RADIUS inside TLS instead of relying on MD5 shared-secret obfuscation', 'RadSec disables accounting', 'RadSec runs without certificates', 'UDP 1812 is only for IPv6'], 0, 'RadSec encrypts the entire AAA exchange in TLS and mitigates MD5 Blast-RADIUS weaknesses.'),
    $q('security-scenarios', 'dnssec', 'DNSSEC Chain', 'Advanced', 'Which DNS record stored in the parent zone (.com) cryptographically authenticates a child zone DNSKEY?', ['RRSIG', 'DS (Delegation Signer)', 'TXT', 'SOA'], 1, 'The parent zone publishes a DS hash of the child Key Signing Key (KSK).'),
    $q('security-scenarios', 'doh', 'DoH Privacy Scope', 'Intermediate', 'What privacy gap remains even when a user enables DNS over HTTPS (DoH)?', ['DNS answers remain uncached', 'The destination IP address and TLS SNI hostname of subsequent HTTPS connections remain visible to the network unless ECH is used', 'DoH exposes passwords in URLs', 'DoH breaks TCP'], 1, 'DoH encrypts DNS lookups, while SNI/IP traffic analysis still reveals visited destinations unless ECH/VPN is used.'),
    $q('security-scenarios', 'ip', 'Stateful vs Stateless Firewall', 'Beginner', 'How does a stateful packet firewall improve on a stateless ACL router?', ['It tracks connection state tables (SYN/ESTABLISHED) so return traffic does not require wide-open inbound ephemeral ports', 'It encrypts all LAN traffic', 'It replaces DNS servers', 'It compiles PHP scripts'], 0, 'Stateful firewalls track active flows and automatically permit valid return packets for established sessions.'),
    $q('security-scenarios', 'ip', 'IDS vs IPS', 'Beginner', 'What is the key operational difference between an IDS and an IPS?', ['IDS detects and alerts out-of-band; IPS sits inline and actively drops/blocks malicious traffic', 'IDS runs on Layer 1 only', 'IPS cannot inspect payloads', 'They are identical terms'], 0, 'Intrusion Detection Systems alert passively; Intrusion Prevention Systems block inline.'),
    $q('security-scenarios', 'tls-ssl', 'Hashing vs Encryption', 'Beginner', 'Which property distinguishes cryptographic hashing (e.g. SHA-256) from symmetric encryption (e.g. AES-GCM)?', ['Hashing is one-way deterministic digesting; encryption is reversible with the secret key', 'Hashing requires an IV for decryption', 'AES-GCM cannot be decrypted', 'SHA-256 compresses arbitrary files losslessly'], 0, 'Hashes verify integrity/passwords one-way; encryption protects confidentiality reversibly with a key.'),
    $q('security-scenarios', 'tls-ssl', 'Password Hashing', 'Beginner', 'Why must web backends hash user passwords with bcrypt/Argon2id rather than fast SHA-256?', ['SHA-256 is too slow for logins', 'Adaptive salted KDFs (bcrypt/Argon2id) add computational cost and unique salts to resist GPU brute-force and rainbow tables', 'Bcrypt allows decrypting forgotten passwords', 'PHP lacks SHA-256'], 1, 'Fast hashes like SHA-256 can be brute-forced at billions of guesses/sec on GPUs; bcrypt/Argon2id intentionally slow cracking.'),
    $q('security-scenarios', 'tls-ssl', 'Digital Signatures', 'Intermediate', 'How does a digital signature verify both sender authenticity and message integrity?', ['Sender encrypts the full file with public key', 'Sender signs the message digest with their PRIVATE key; anyone verifies with the sender PUBLIC key', 'Sender appends plaintext password', 'Receiver signs with private key'], 1, 'Only the holder of the private key could produce a signature verifiable by the matching public key.'),
    $q('security-scenarios', 'tls-ssl', 'AEAD Encryption', 'Intermediate', 'Why are AES-GCM and ChaCha20-Poly1305 preferred over unauthenticated AES-CBC?', ['AEAD provides built-in ciphertext integrity/authentication tag alongside confidentiality', 'AES-CBC uses 4096-bit blocks', 'AES-GCM skips nonces', 'CBC is faster on modern CPUs'], 0, 'Authenticated Encryption with Associated Data (AEAD) prevents padding-oracle and ciphertext tampering attacks.'),
    $q('security-scenarios', 'https', 'SQL Injection Defense', 'Beginner', 'Which PHP PDO practice completely prevents SQL injection when handling user-supplied search strings?', ['Wrapping input in addslashes()', 'Using parameterized PDO prepared statements with bound values', 'Base64-encoding SQL strings', 'Blocking the word SELECT in JavaScript'], 1, 'Prepared statements separate SQL syntax from bound parameter values at the database driver level.'),
    $q('security-scenarios', 'https', 'XSS Defense', 'Beginner', 'How does React JSX protect against reflected Cross-Site Scripting (XSS) by default?', ['By escaping interpolated text values instead of injecting raw HTML unless dangerouslySetInnerHTML is used', 'By disabling cookies', 'By encrypting CSS files', 'By blocking GET requests'], 0, 'React escapes string expressions rendered in JSX, neutralizing injected `<script>` tags.'),
    $q('security-scenarios', 'https', 'CSRF Defense', 'Intermediate', 'Which combination best defends cookie-authenticated PHP sessions against Cross-Site Request Forgery (CSRF)?', ['Storing passwords in localStorage', 'SameSite=Lax/Strict cookies plus unpredictable per-session CSRF tokens or strict Origin checks', 'Using HTTP GET for delete actions', 'Disabling TLS'], 1, 'SameSite cookies and CSRF tokens/Origin verification prevent forged cross-site state-changing requests.'),
    $q('security-scenarios', 'https', 'Cookie Security Flags', 'Beginner', 'What does setting the HttpOnly flag on a PHP session cookie prevent?', ['JavaScript `document.cookie` from reading the session ID during an XSS attack', 'Sending the cookie over HTTPS', 'Browser cookie persistence', 'CORS preflight requests'], 0, 'HttpOnly blocks client-side script access to sensitive session cookies.'),
    $q('security-scenarios', 'https', 'SSRF Defense', 'Advanced', 'Why must a server-side API testing proxy (API Playground) block 127.0.0.1, 10.0.0.0/8, and 169.254.169.254?', ['To prevent Server-Side Request Forgery (SSRF) against localhost services and cloud metadata endpoints', 'To speed up React rendering', 'To disable IPv6 SLAAC', 'To compress JSON payloads'], 0, 'Unrestricted server fetching lets attackers probe internal services and cloud IAM metadata (169.254.169.254).'),
    $q('security-scenarios', 'https', 'SSRF Redirect Bypass', 'Advanced', 'Why must an SSRF-safe PHP cURL proxy disable automatic HTTP redirects (CURLOPT_FOLLOWLOCATION = false)?', ['Redirects are invalid in HTTP/1.1', 'An attacker public URL could return 302 Location: http://127.0.0.1/admin after initial DNS checks pass', 'cURL crashes on 301', 'Redirects strip JSON bodies'], 1, 'Checking DNS once before cURL is insufficient if cURL follows an external 302 redirect to an internal IP.'),
    $q('security-scenarios', 'https', 'Authentication vs Authorization', 'Beginner', 'What distinguishes Authentication (AuthN) from Authorization (AuthZ)?', ['AuthN verifies who the user is; AuthZ checks what resources/actions that identity is permitted to perform', 'AuthN uses RBAC; AuthZ uses passwords', 'They mean the same thing', 'AuthZ happens before login'], 0, 'Authentication establishes identity (401 on failure); Authorization enforces permissions/roles (403 on failure).'),
    $q('security-scenarios', 'https', 'IDOR / BOLA', 'Intermediate', 'An authenticated student changes `/api/exams/attempts/5` to `/6` and reads another student exam. What vulnerability is this?', ['XSS', 'Broken Object Level Authorization (BOLA / IDOR)', 'ARP Spoofing', 'Buffer Overflow'], 1, 'Failing to check `WHERE id = :id AND user_id = :auth_user_id` allows unauthorized access to other users records.'),
    $q('security-scenarios', 'https', 'Rate Limiting', 'Beginner', 'Why is DB-backed rate limiting applied to `/api/auth/login` and `/api/auth/forgot-password`?', ['To compress responses', 'To throttle credential stuffing, password spraying, and token flooding', 'To disable HTTPS', 'To replace password hashing'], 1, 'Rate limiting caps automated guessing attempts per IP/account window and returns HTTP 429.'),
    $q('security-scenarios', 'https', 'JWT Inspection vs Trust', 'Intermediate', 'Why can anyone decode a JWT header and payload with Base64Url without knowing the signing secret?', ['JWTs are signed for integrity, not encrypted (unless JWE is used)', 'JWTs have no header', 'Base64 is military-grade encryption', 'JWTs only run over UDP'], 0, 'Standard JWS JWT claims are Base64Url-encoded plaintext; only the signature verifies authenticity.'),
    $q('security-scenarios', 'https', 'Session Fixation', 'Intermediate', 'Why does Netprotocol Explorer Pro call `session_regenerate_id(true)` immediately after successful login?', ['To clear browser localStorage', 'To prevent session fixation by issuing a fresh session ID upon privilege elevation', 'To compress the cookie', 'To reset MySQL auto-increment'], 1, 'Regenerating the session ID invalidates any pre-login session identifier an attacker may have planted.'),
    $q('security-scenarios', 'https', 'Least Privilege DB', 'Intermediate', 'Why should a production PHP web app connect to MySQL with a dedicated app user rather than `root`?', ['`root` cannot use PDO', 'Limiting privileges to the single app database (SELECT/INSERT/UPDATE/DELETE) contains blast radius if compromised', 'App users bypass InnoDB locks', '`root` disables UTF-8'], 1, 'Principle of least privilege prevents a single app flaw from accessing unrelated databases or FILE/SUPER privileges.'),
];

foreach ($secSpecific as $item) {
    $scenarios[] = $item;
}

return $scenarios;
