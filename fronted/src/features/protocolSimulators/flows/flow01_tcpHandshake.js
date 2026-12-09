import { createPacketSpec } from '../engine/packetFactory.js';

const BASE_DEVICES = [
  { id: 'client', name: 'Client Workstation', role: 'TCP Active Opener', ip: '192.168.1.25', type: 'client', x: 140, y: 170 },
  { id: 'router', name: 'Edge Router', role: 'L3 Forwarding Hop', ip: '192.168.1.1', type: 'router', x: 400, y: 170 },
  { id: 'server', name: 'Application Server', role: 'TCP Passive Listener', ip: '93.184.216.34', type: 'server', x: 660, y: 170 },
];

const CONNECTIONS = [
  { id: 'c-r', from: 'client', to: 'router', label: 'LAN Gigabit' },
  { id: 'r-s', from: 'router', to: 'server', label: 'WAN Fiber' },
];

export const tcpHandshakeFlow = {
  id: 'tcp-handshake',
  flowNumber: 1,
  name: 'TCP Three-Way Handshake',
  category: 'Transport Layer',
  difficulty: 'Beginner',
  summary: 'Synchronizes sequence numbers and establishes a reliable full-duplex TCP connection.',
  educationalNote: 'Uses simplified educational ISN values (1000 / 5000); production stacks use cryptographically randomized 32-bit ISNs.',
  supportsInteractive: { srcIp: true, dstIp: true, srcPort: true, dstPort: true },
  devices: BASE_DEVICES,
  connections: CONNECTIONS,
  defaultScenario: 'success',
  scenarios: {
    success: {
      label: 'Standard 3-Way Handshake (Success)',
      outcome: 'success',
      completionBanner: 'TCP CONNECTION ESTABLISHED',
      steps: [
        {
          title: 'Client sends SYN (Seq = 1000)',
          activeEdge: 'c-r',
          highlightDevices: ['client', 'router'],
          deviceStates: { client: 'SYN_SENT', router: 'Forwarding', server: 'LISTEN' },
          explanation: 'Client opens socket, allocates ephemeral source port 52410, and sends SYN with Initial Sequence Number 1000.',
          terminology: 'SYN flag = 1, MSS = 1460 bytes, Window = 65535.',
          packet: createPacketSpec({
            id: 'tcp-1', protocol: 'TCP', type: 'SYN', label: 'SYN (Seq=1000)',
            from: 'client', to: 'server', srcPort: '52410', dstPort: '443', seq: 1000, ack: 0,
            headers: { Flags: 'SYN=1', Seq: 1000, Ack: 0, Window: 65535, MSS: 1460 },
            payload: 'Empty (0 bytes control segment)',
            bytes: [0xcc, 0xba, 0x01, 0xbb, 0x00, 0x00, 0x03, 0xe8, 0x00, 0x00, 0x00, 0x00, 0x50, 0x02, 0xff, 0xff],
          }),
        },
        {
          title: 'Server replies SYN-ACK (Seq = 5000, Ack = 1001)',
          activeEdge: 'r-s',
          highlightDevices: ['server', 'router', 'client'],
          deviceStates: { client: 'SYN_SENT', router: 'Forwarding', server: 'SYN_RCVD' },
          explanation: 'Server allocates Transmission Control Block (TCB), selects its own ISN 5000, and acknowledges Client ISN + 1 (1001).',
          terminology: 'SYN-ACK consumes 1 sequence number logically so Ack = 1001.',
          packet: createPacketSpec({
            id: 'tcp-2', protocol: 'TCP', type: 'SYN-ACK', label: 'SYN-ACK (Seq=5000, Ack=1001)',
            from: 'server', to: 'client', srcPort: '443', dstPort: '52410', seq: 5000, ack: 1001,
            headers: { Flags: 'SYN=1, ACK=1', Seq: 5000, Ack: 1001, Window: 64240, MSS: 1460 },
            payload: 'Empty (Handshake negotiation)',
          }),
        },
        {
          title: 'Client sends final ACK (Ack = 5001)',
          activeEdge: 'c-r',
          highlightDevices: ['client', 'server'],
          deviceStates: { client: 'ESTABLISHED', router: 'Forwarding', server: 'ESTABLISHED' },
          explanation: 'Client confirms server ISN + 1 (5001). Both endpoints enter ESTABLISHED state and can send application bytes.',
          terminology: 'TCP CONNECTION ESTABLISHED — Ready for TLS or HTTP payload.',
          packet: createPacketSpec({
            id: 'tcp-3', protocol: 'TCP', type: 'ACK', label: 'ACK (Ack=5001)',
            from: 'client', to: 'server', srcPort: '52410', dstPort: '443', seq: 1001, ack: 5001,
            state: 'delivered',
            headers: { Flags: 'ACK=1', Seq: 1001, Ack: 5001, Window: 65535 },
            payload: 'TCP CONNECTION ESTABLISHED',
          }),
        },
      ],
    },
    port_closed: {
      label: 'Failure: Closed Destination Port (RST-ACK)',
      outcome: 'failure',
      completionBanner: 'CONNECTION REFUSED (TCP RST RECEIVED)',
      steps: [
        {
          title: 'Client sends SYN to closed port',
          activeEdge: 'c-r',
          highlightDevices: ['client'],
          deviceStates: { client: 'SYN_SENT', router: 'Forwarding', server: 'PORT_CLOSED' },
          explanation: 'Client sends SYN toward Server destination port assuming a service is listening.',
          terminology: 'Half-open initiation.',
          packet: createPacketSpec({
            id: 'tcp-f1', protocol: 'TCP', type: 'SYN', label: 'SYN (Port 8443)',
            from: 'client', to: 'server', srcPort: '52411', dstPort: '8443', seq: 2000, ack: 0,
            headers: { Flags: 'SYN=1', Seq: 2000, Ack: 0 },
            payload: 'Attempt connection',
          }),
        },
        {
          title: 'Server immediately rejects with RST-ACK',
          activeEdge: 'r-s',
          highlightDevices: ['server', 'client'],
          deviceStates: { client: 'CLOSED (ECONNREFUSED)', router: 'Forwarding', server: 'CLOSED' },
          explanation: 'No socket is bound on the target port, so OS kernel sends TCP RST+ACK aborting the handshake immediately.',
          terminology: 'RST=1 resets state without entering TIME_WAIT.',
          packet: createPacketSpec({
            id: 'tcp-f2', protocol: 'TCP', type: 'RST-ACK', label: 'RST-ACK (Refused)',
            from: 'server', to: 'client', srcPort: '8443', dstPort: '52411', seq: 0, ack: 2001,
            state: 'error',
            headers: { Flags: 'RST=1, ACK=1', Seq: 0, Ack: 2001 },
            payload: 'Error: Connection Refused',
          }),
        },
      ],
    },
  },
  challenge: {
    question: 'During a TCP handshake, the client sends SYN (Seq=1000) and the server immediately replies with RST=1, ACK=1 (Ack=1001). What is the most likely cause?',
    options: [
      { id: 'closed_port', label: 'No application process is listening on the server target port (ECONNREFUSED).' },
      { id: 'mtu_error', label: 'The server window size exceeded 65535 bytes.' },
      { id: 'dns_miss', label: 'DNS caching TTL expired mid-handshake.' },
    ],
    correctId: 'closed_port',
    explanation: 'A server OS responds directly with TCP RST+ACK when receiving a SYN segment for a port that has no active listening socket.',
  },
};
