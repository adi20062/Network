import { createPacketSpec } from '../engine/packetFactory.js';

const DEVICES = [
  { id: 'client', name: 'WebSocket Browser', role: 'WSS Client', ip: '192.168.1.44', type: 'client', x: 150, y: 170 },
  { id: 'gw', name: 'Reverse Proxy (WSS)', role: 'Upgrade Terminator', ip: '10.0.1.5', type: 'firewall', x: 400, y: 170 },
  { id: 'server', name: 'Realtime Event Server', role: 'Persistent WS Engine', ip: '10.0.2.88', type: 'server', x: 650, y: 170 },
];

const CONNECTIONS = [
  { id: 'c-g', from: 'client', to: 'gw', label: 'WSS 443 Persistent' },
  { id: 'g-s', from: 'gw', to: 'server', label: 'Full-Duplex Socket' },
];

export const websocketConnectionFlow = {
  id: 'websocket-comm',
  flowNumber: 10,
  name: 'WebSocket Communication',
  category: 'Application & Web',
  difficulty: 'Intermediate',
  summary: 'HTTP 101 Switching Protocols handshake, masked bidirectional frames, server push, and clean Close frame.',
  supportsInteractive: { srcIp: true, dstIp: true, dstPort: true },
  devices: DEVICES,
  connections: CONNECTIONS,
  defaultScenario: 'success',
  scenarios: {
    success: {
      label: 'Upgrade Handshake + Full-Duplex Messages + Close',
      outcome: 'success',
      completionBanner: 'WEBSOCKET FULL-DUPLEX STREAM & CLEAN CLOSE (1000)',
      steps: [
        {
          title: '1. Client sends HTTP GET with Upgrade: websocket',
          activeEdge: 'c-g',
          highlightDevices: ['client', 'server'],
          deviceStates: { client: 'CONNECTING', gw: 'Passing Upgrade', server: 'Validating Key' },
          explanation: 'Client starts with a standard HTTP request carrying Upgrade: websocket and Sec-WebSocket-Key nonce.',
          terminology: 'Starts over port 80/443 compatible with existing HTTP proxies.',
          packet: createPacketSpec({
            id: 'ws-1', protocol: 'HTTP->WS', type: 'UPGRADE_REQ', label: 'GET Upgrade: websocket',
            from: 'client', to: 'server', srcPort: '58100', dstPort: '443',
            headers: { Connection: 'Upgrade', Upgrade: 'websocket', 'Sec-WebSocket-Version': 13 },
            payload: 'Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==',
          }),
        },
        {
          title: '2. Server replies HTTP 101 Switching Protocols',
          activeEdge: 'g-s',
          highlightDevices: ['server', 'client'],
          deviceStates: { client: 'OPEN (Full-Duplex)', gw: 'Tunnel Active', server: 'OPEN' },
          explanation: 'Server computes SHA-1+Base64 Sec-WebSocket-Accept and switches the TCP socket from HTTP to persistent WebSocket frames.',
          terminology: 'HTTP overhead ends after 101 response.',
          packet: createPacketSpec({
            id: 'ws-2', protocol: 'WebSocket', type: '101_SWITCH', label: '101 Switching Protocols',
            from: 'server', to: 'client', srcPort: '443', dstPort: '58100',
            headers: { Status: '101 Switching Protocols', Upgrade: 'websocket' },
            payload: 'Socket upgraded to persistent bidirectional stream',
          }),
        },
        {
          title: '3. Client sends Masked Text Frame -> Server Pushes Real-Time Event',
          activeEdge: 'c-g',
          highlightDevices: ['client', 'server'],
          deviceStates: { client: 'Tx Masked Frame', server: 'Pushing Telemetry' },
          explanation: 'Client-to-server frames must set Mask=1 (2-14 byte frame header) while server pushes unsolicited updates anytime.',
          terminology: 'Opcode 0x1 = Text, 0x2 = Binary, 0x9/0xA = Ping/Pong.',
          packet: createPacketSpec({
            id: 'ws-3', protocol: 'WebSocket', type: 'TEXT_FRAME', label: 'Bidirectional Text Frames',
            from: 'server', to: 'client', srcPort: '443', dstPort: '58100',
            headers: { FIN: 1, Opcode: '0x1 (Text)', FrameHeader: '2 bytes' },
            payload: '{"event":"packet_telemetry","rtt_ms":12}',
          }),
        },
        {
          title: '4. Clean Closure: Opcode 0x8 Close Frame (Code 1000)',
          activeEdge: 'c-g',
          highlightDevices: ['client', 'server'],
          deviceStates: { client: 'CLOSED (1000)', gw: 'Closed', server: 'CLOSED (1000)' },
          explanation: 'Client initiates closing handshake with Opcode 0x8 status 1000 (Normal Closure) and server echoes Close.',
          terminology: 'Close frame prevents truncated stream ambiguity.',
          packet: createPacketSpec({
            id: 'ws-4', protocol: 'WebSocket', type: 'CLOSE_FRAME', label: 'Close Frame (1000 Normal)',
            from: 'client', to: 'server', srcPort: '58100', dstPort: '443',
            state: 'delivered',
            headers: { Opcode: '0x8 (Close)', StatusCode: 1000 },
            payload: 'Graceful socket close',
          }),
        },
      ],
    },
    interrupted: {
      label: 'Failure: Network Drop (Code 1006 Abnormal Close)',
      outcome: 'failure',
      completionBanner: 'WEBSOCKET DISCONNECTED ABNORMALLY (CODE 1006)',
      steps: [
        {
          title: 'Client sends Ping heartbeat (Opcode 0x9) after link drop',
          activeEdge: 'g-s',
          highlightDevices: ['client', 'gw'],
          deviceStates: { client: 'Heartbeat Lost!', gw: 'Link Down', server: 'Keepalive Expired' },
          explanation: 'Network drops abruptly without Close frame; Ping heartbeat receives no Pong.',
          terminology: 'Client reconnects using exponential backoff.',
          packet: createPacketSpec({
            id: 'ws-f1', protocol: 'WebSocket', type: 'PING_DROP', label: 'Ping Unanswered -> 1006',
            from: 'client', to: 'server', state: 'dropped',
            headers: { Opcode: '0x9 (Ping)', CloseCode: '1006 (Abnormal Closure)' },
            payload: 'Connection lost without Close frame',
          }),
        },
      ],
    },
  },
  challenge: {
    question: 'Why does the WebSocket specification require clients to XOR-mask all client-to-server frames?',
    options: [
      { id: 'cache', label: 'To prevent cache-poisoning attacks against legacy transparent HTTP proxies on shared networks.' },
      { id: 'tls', label: 'Masking provides AES-256 encryption without HTTPS.' },
      { id: 'port', label: 'Browsers cannot open sockets over port 443 without XOR.' },
    ],
    correctId: 'cache',
    explanation: 'Masking uses a 32-bit random key per frame so malicious scripts cannot craft predictable byte sequences that trick old intermediaries.',
  },
};
