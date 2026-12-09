import { createPacketSpec } from '../engine/packetFactory.js';

const DEVICES = [
  { id: 'client', name: 'Telemetry / VoIP Client', role: 'UDP Datagram Sender', ip: '192.168.50.10', type: 'client', x: 150, y: 170 },
  { id: 'router', name: 'Transit Router', role: 'Best-Effort Forwarding', ip: '192.168.50.1', type: 'router', x: 400, y: 170 },
  { id: 'server', name: 'Media / DNS Receiver', role: 'UDP Listener (Port 9001)', ip: '198.51.100.20', type: 'server', x: 650, y: 170 },
];

const CONNECTIONS = [
  { id: 'c-r', from: 'client', to: 'router', label: 'Stateless Hop 1' },
  { id: 'r-s', from: 'router', to: 'server', label: 'Best-Effort WAN' },
];

export const udpCommunicationFlow = {
  id: 'udp-communication',
  flowNumber: 3,
  name: 'UDP Communication',
  category: 'Transport Layer',
  difficulty: 'Beginner',
  summary: 'Minimal 8-byte header, zero connection handshake, no ACKs, and no retransmission.',
  educationalNote: 'Unlike TCP, UDP treats each datagram independently without connection state or delivery guarantees.',
  supportsInteractive: { srcIp: true, dstIp: true, srcPort: true, dstPort: true },
  devices: DEVICES,
  connections: CONNECTIONS,
  defaultScenario: 'success',
  scenarios: {
    success: {
      label: 'Stateless Datagram Exchange (Success)',
      outcome: 'success',
      completionBanner: 'INDEPENDENT UDP DATAGRAMS DELIVERED',
      steps: [
        {
          title: 'Client fires Datagram #1 immediately (No handshake)',
          activeEdge: 'c-r',
          highlightDevices: ['client', 'server'],
          deviceStates: { client: 'Fire & Forget', router: 'Forwarding', server: 'Rx Datagram #1' },
          explanation: 'Client wraps payload in an 8-byte UDP header (SrcPort, DstPort, Length, Checksum) and transmits immediately.',
          terminology: 'Low latency overhead — zero RTT setup.',
          packet: createPacketSpec({
            id: 'udp-1', protocol: 'UDP', type: 'DATAGRAM', label: 'UDP #1 (Len=40B)',
            from: 'client', to: 'server', srcPort: '54001', dstPort: '9001',
            headers: { SrcPort: 54001, DstPort: 9001, Length: '40 bytes', Checksum: '0x4A12' },
            payload: 'Voice frame #101 (20ms audio)',
            bytes: [0xd2, 0xf1, 0x23, 0x29, 0x00, 0x28, 0x4a, 0x12, 0x56, 0x6f, 0x69, 0x63, 0x65, 0x2d, 0x30, 0x31],
          }),
        },
        {
          title: 'Server optionally returns independent UDP response',
          activeEdge: 'r-s',
          highlightDevices: ['server', 'client'],
          deviceStates: { client: 'Rx Reply', router: 'Forwarding', server: 'Stateless' },
          explanation: 'Server replies directly using source IP/port without allocating per-client sequence state.',
          terminology: 'Application must handle ordering/loss itself if needed.',
          packet: createPacketSpec({
            id: 'udp-2', protocol: 'UDP', type: 'DATAGRAM', label: 'UDP Reply (Len=24B)',
            from: 'server', to: 'client', srcPort: '9001', dstPort: '54001',
            state: 'delivered',
            headers: { SrcPort: 9001, DstPort: 54001, Length: '24 bytes', Checksum: '0x9C01' },
            payload: '{"telemetry_ok":true}',
          }),
        },
      ],
    },
    missing_packet: {
      label: 'Failure: Dropped Datagram (No Retransmission)',
      outcome: 'failure',
      completionBanner: 'DATAGRAM #2 DROPPED — UDP DOES NOT RETRANSMIT',
      steps: [
        {
          title: 'Datagram #1 arrives cleanly',
          activeEdge: 'c-r',
          highlightDevices: ['client', 'server'],
          deviceStates: { client: 'Sent #1', router: 'Forwarded', server: 'Received #1' },
          explanation: 'First UDP packet passes router cleanly.',
          terminology: 'No ACK returned.',
          packet: createPacketSpec({
            id: 'udp-l1', protocol: 'UDP', type: 'DATAGRAM', label: 'UDP Datagram #1',
            from: 'client', to: 'server', srcPort: '54001', dstPort: '9001',
            headers: { Length: '40B', Checksum: '0x4A12' },
            payload: 'Datagram #1',
          }),
        },
        {
          title: 'Datagram #2 lost in transit — sender never knows',
          activeEdge: 'r-s',
          highlightDevices: ['router'],
          deviceStates: { client: 'Unaware of Loss', router: 'Dropped #2', server: 'Idle' },
          explanation: 'UDP has no timers, no sequence numbers, and no ACKs, so Datagram #2 vanishes without automatic retry.',
          terminology: 'Real-time voice/video prefer stale-frame skip over blocking delay.',
          packet: createPacketSpec({
            id: 'udp-l2', protocol: 'UDP', type: 'DROP', label: 'UDP Datagram #2 LOST',
            from: 'client', to: 'server', srcPort: '54001', dstPort: '9001',
            state: 'dropped',
            headers: { Length: '40B', Checksum: '0x4B09' },
            payload: 'Datagram #2 dropped (unrecovered)',
          }),
        },
      ],
    },
  },
  challenge: {
    question: 'Why do live DNS queries and VoIP streams frequently choose UDP over TCP?',
    options: [
      { id: 'overhead', label: 'Zero handshake delay and no head-of-line blocking retransmission stalls.' },
      { id: 'encrypt', label: 'UDP encrypts payloads natively at Layer 4.' },
      { id: 'ack', label: 'UDP uses three-way ACKs for faster recovery.' },
    ],
    correctId: 'overhead',
    explanation: 'UDP skips the 3-way handshake and sends datagrams independently without stalling later frames for an older dropped packet.',
  },
};
