import { createPacketSpec } from '../engine/packetFactory.js';

const DEVICES = [
  { id: 'client', name: 'HTTP/3 Client', role: 'QUIC Endpoint (Wi-Fi -> 5G)', ip: '192.168.1.75', type: 'wireless', x: 140, y: 170 },
  { id: 'router', name: 'NAT / Mobile Edge', role: 'UDP Port Router', ip: '172.16.40.1', type: 'router', x: 400, y: 170 },
  { id: 'server', name: 'QUIC HTTP/3 Server', role: 'UDP Port 443 + TLS 1.3', ip: '104.16.132.229', type: 'server', x: 660, y: 170 },
];

const CONNECTIONS = [
  { id: 'c-r', from: 'client', to: 'router', label: 'UDP 443 Path' },
  { id: 'r-s', from: 'router', to: 'server', label: 'QUIC Encrypted UDP', encrypted: true },
];

export const quicHttp3Flow = {
  id: 'quic-http3',
  flowNumber: 13,
  name: 'QUIC and HTTP/3',
  category: 'Transport Layer',
  difficulty: 'Advanced',
  summary: 'UDP-based 1-RTT QUIC transport integrating TLS 1.3, independent HTTP/3 stream multiplexing, loss recovery, and Connection ID migration.',
  supportsInteractive: { srcIp: true, dstIp: true, dstPort: true },
  devices: DEVICES,
  connections: CONNECTIONS,
  defaultScenario: 'success',
  scenarios: {
    success: {
      label: '1-RTT Setup + Multiplexed Streams + Connection Migration',
      outcome: 'success',
      completionBanner: 'HTTP/3 QUIC SESSION MIGRATED & STREAMS COMPLETED',
      steps: [
        {
          title: '1. Client sends QUIC Initial packet (UDP 443 + Embedded TLS 1.3 ClientHello)',
          activeEdge: 'c-r',
          highlightDevices: ['client', 'server'],
          deviceStates: { client: 'Initial Pkt #0', router: 'UDP Forwarding', server: '1-RTT Handshake' },
          explanation: 'QUIC combines transport setup and TLS 1.3 key exchange into one round-trip over UDP port 443 with Connection ID (DCID).',
          terminology: 'Eliminates separate TCP 3-way handshake before TLS.',
          packet: createPacketSpec({
            id: 'quic-1', protocol: 'QUIC / TLS 1.3', type: 'INITIAL', label: 'QUIC Initial (Pkt #0 + TLS Hello)',
            from: 'client', to: 'server', srcPort: '60100', dstPort: '443', encrypted: true, state: 'encrypted',
            headers: { PacketNum: 0, DCID: '0x8f3a11bc', Transport: 'UDP 443', ALPN: 'h3' },
            payload: 'Embedded TLS 1.3 ClientHello',
          }),
        },
        {
          title: '2. Server answers QUIC Initial + Handshake (TLS Cert & Finished)',
          activeEdge: 'r-s',
          highlightDevices: ['server', 'client'],
          deviceStates: { client: '1-RTT Keys Ready', router: 'UDP Forwarding', server: 'Handshake Acked' },
          explanation: 'Server replies with TLS ServerHello, certificate, and 1-RTT transport parameters within a single RTT.',
          terminology: 'Header & payload encrypted at QUIC packet layer.',
          packet: createPacketSpec({
            id: 'quic-2', protocol: 'QUIC', type: 'HANDSHAKE', label: 'Server Initial + Handshake',
            from: 'server', to: 'client', srcPort: '443', dstPort: '60100', encrypted: true, state: 'encrypted',
            headers: { SCID: '0x2c4e9901', ALPN: 'HTTP/3' },
            payload: 'TLS Keys Validated in 1 RTT',
          }),
        },
        {
          title: '3. Multiplexed HTTP/3 Streams (Stream 0 HTML & Stream 4 API JSON)',
          activeEdge: 'r-s',
          highlightDevices: ['server', 'client'],
          deviceStates: { client: 'No Head-of-Line Block!', router: 'Stream 4 Lost/Retried', server: 'Mux Streams' },
          explanation: 'Even if a Stream 4 packet drops and recovers independently, Stream 0 delivers immediately to the app without TCP HoL blocking.',
          terminology: 'Independent per-stream ordering over one Connection ID.',
          packet: createPacketSpec({
            id: 'quic-3', protocol: 'HTTP/3', type: '1RTT_STREAMS', label: 'Stream 0 + Stream 4 (Pkt #5)',
            from: 'server', to: 'client', srcPort: '443', dstPort: '60100', encrypted: true, state: 'retransmitted',
            headers: { PacketNum: 5, StreamIDs: '0 (GET /), 4 (GET /api)', ACK_Frame: 'Received' },
            payload: 'Independent multiplexed HTTP/3 frames',
          }),
        },
        {
          title: '4. Client roams Wi-Fi -> 5G: Same Connection ID survives IP change!',
          activeEdge: 'c-r',
          highlightDevices: ['client', 'server'],
          deviceStates: { client: '5G IP (172.20.8.9)', router: 'Path Validated', server: 'CID Preserved!' },
          explanation: 'Client switches network interface IP from Wi-Fi to 5G; Server recognizes unchanged QUIC Connection ID and continues seamlessly.',
          terminology: 'TCP ties connections to IP:Port tuple; QUIC uses cryptographic CID.',
          packet: createPacketSpec({
            id: 'quic-4', protocol: 'QUIC', type: 'PATH_CHALLENGE', label: 'Connection Migration (CID Kept)',
            from: 'client', to: 'server', srcIpOverride: '172.20.8.9', srcPort: '41002', dstPort: '443',
            state: 'delivered', encrypted: true,
            headers: { CID: '0x2c4e9901', NewIP: '172.20.8.9', Frame: 'PATH_CHALLENGE / RESPONSE' },
            payload: 'Session kept alive across Wi-Fi -> 5G transition',
          }),
        },
      ],
    },
    udp_blocked: {
      label: 'Failure: Firewall Blocks UDP/443 -> HTTP/2 Fallback',
      outcome: 'failure',
      completionBanner: 'UDP/443 BLOCKED — BROWSER FALLBACK TO TCP + TLS 1.3 (HTTP/2)',
      steps: [
        {
          title: 'Strict enterprise firewall drops QUIC UDP/443 Initial packets',
          activeEdge: 'c-r',
          highlightDevices: ['client', 'router'],
          deviceStates: { client: 'UDP Blocked -> TCP Fallback', router: 'Drop UDP/443', server: 'Serving h2/TCP' },
          explanation: 'If corporate firewall drops outbound UDP 443, Happy Eyeballs falls back gracefully to TCP/HTTPS on port 443.',
          terminology: 'Alt-Svc / HTTPS DNS hints enable fast fallback.',
          packet: createPacketSpec({
            id: 'quic-f1', protocol: 'QUIC', type: 'UDP_DROPPED', label: 'QUIC Initial Dropped @ FW',
            from: 'client', to: 'server', srcPort: '60101', dstPort: '443', state: 'dropped',
            headers: { Transport: 'UDP 443', Action: 'Firewall Drop' },
            payload: 'Fallback triggered to HTTP/2 over TCP',
          }),
        },
      ],
    },
  },
  challenge: {
    question: 'Why does HTTP/3 over QUIC survive switching from Wi-Fi to cellular 5G without dropping active downloads?',
    options: [
      { id: 'cid', label: 'QUIC identifies sessions using a cryptographic Connection ID independent of source IP/Port tuples.' },
      { id: 'dns', label: 'QUIC disables encryption while switching towers.' },
      { id: 'tcp', label: 'QUIC opens three parallel TCP handshakes per tab.' },
    ],
    correctId: 'cid',
    explanation: 'Because QUIC tracks sessions by Connection ID rather than the 4-tuple (SrcIP/Port), changing client IPs only triggers PATH_CHALLENGE without resetting streams.',
  },
};
