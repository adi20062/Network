import { createPacketSpec } from '../engine/packetFactory.js';

const DEVICES = [
  { id: 'client', name: 'Sender Host', role: 'Sliding Window Producer', ip: '10.10.1.15', type: 'client', x: 140, y: 170 },
  { id: 'router', name: 'Core Switch / Router', role: 'Congestion Point', ip: '10.10.1.1', type: 'router', x: 400, y: 170 },
  { id: 'server', name: 'Receiver Server', role: 'Stream Reassembly', ip: '10.10.2.50', type: 'server', x: 660, y: 170 },
];

const CONNECTIONS = [
  { id: 'c-r', from: 'client', to: 'router', label: '1 Gbps' },
  { id: 'r-s', from: 'router', to: 'server', label: 'WAN Link' },
];

export const tcpTransmissionFlow = {
  id: 'tcp-transmission',
  flowNumber: 2,
  name: 'TCP Data Transmission',
  category: 'Transport Layer',
  difficulty: 'Intermediate',
  summary: 'Reliable segmentation, sliding window flow control, duplicate ACKs, and loss recovery.',
  supportsInteractive: { srcIp: true, dstIp: true, srcPort: true, dstPort: true },
  devices: DEVICES,
  connections: CONNECTIONS,
  defaultScenario: 'packet_loss_recovery',
  scenarios: {
    packet_loss_recovery: {
      label: 'Packet Loss & Fast Retransmission (Success)',
      outcome: 'success',
      completionBanner: 'ALL TCP SEGMENTS REASSEMBLED IN ORDER',
      steps: [
        {
          title: 'Application writes stream -> TCP segments Chunk #1 (Seq=1..1000)',
          activeEdge: 'c-r',
          highlightDevices: ['client', 'server'],
          deviceStates: { client: 'Window=3KB', router: 'Forwarding', server: 'RecvBuf=1KB' },
          explanation: 'Sender segments application payload into MSS-sized chunks and transmits Segment #1 (bytes 1-1000).',
          terminology: 'Cumulative ACK expects next byte offset.',
          packet: createPacketSpec({
            id: 'tx-1', protocol: 'TCP', type: 'PSH-ACK', label: 'Seg #1 (Seq=1, Len=1000)',
            from: 'client', to: 'server', srcPort: '53100', dstPort: '443', seq: 1, ack: 1,
            headers: { Seq: 1, PayloadLen: 1000, Window: 4096 },
            payload: 'HTTP Request Chunk #1 (1000 bytes)',
          }),
        },
        {
          title: 'Segment #2 (Seq=1001..2000) dropped by congested link',
          activeEdge: 'r-s',
          highlightDevices: ['router'],
          deviceStates: { client: 'Sending...', router: 'Queue Drop!', server: 'Waiting 1001' },
          explanation: 'Network congestion drops Segment #2 mid-flight before it reaches the receiver.',
          terminology: 'Gap in sequence numbers triggers duplicate ACKs when later segments arrive.',
          packet: createPacketSpec({
            id: 'tx-2', protocol: 'TCP', type: 'DATA_DROP', label: 'Seg #2 (Seq=1001) DROPPED',
            from: 'client', to: 'server', srcPort: '53100', dstPort: '443', seq: 1001, ack: 1,
            state: 'dropped',
            headers: { Seq: 1001, PayloadLen: 1000 },
            payload: 'Lost Segment #2 (bytes 1001-2000)',
          }),
        },
        {
          title: 'Segment #3 arrives out-of-order -> Server sends Dup ACK=1001',
          activeEdge: 'r-s',
          highlightDevices: ['server', 'client'],
          deviceStates: { client: 'DupACK x3', router: 'Forwarding', server: 'Buffered #3' },
          explanation: 'Receiver buffers Segment #3 out-of-order and emits duplicate ACK=1001 signaling missing bytes starting at 1001.',
          terminology: '3 Duplicate ACKs trigger Fast Retransmit before timeout.',
          packet: createPacketSpec({
            id: 'tx-3', protocol: 'TCP', type: 'DUP-ACK', label: 'Dup ACK = 1001 (Missing #2)',
            from: 'server', to: 'client', srcPort: '443', dstPort: '53100', seq: 1, ack: 1001,
            headers: { Flags: 'ACK=1', Ack: 1001, SACK: '2001-3001' },
            payload: 'Duplicate ACK requesting Seq=1001',
          }),
        },
        {
          title: 'Client Fast-Retransmits Segment #2 (Seq=1001)',
          activeEdge: 'c-r',
          highlightDevices: ['client', 'server'],
          deviceStates: { client: 'Fast Retransmit', router: 'Forwarding', server: 'Reassembling' },
          explanation: 'Client immediately retransmits Segment #2. Receiver fills the gap (1001..2000) and merges buffered Segment #3.',
          terminology: 'Sliding window advances smoothly once gap is filled.',
          packet: createPacketSpec({
            id: 'tx-4', protocol: 'TCP', type: 'RETRANSMIT', label: 'Retransmit Seg #2 (Seq=1001)',
            from: 'client', to: 'server', srcPort: '53100', dstPort: '443', seq: 1001, ack: 1,
            state: 'retransmitted',
            headers: { Flags: 'PSH,ACK', Seq: 1001, PayloadLen: 1000 },
            payload: 'Retransmitted bytes 1001-2000',
          }),
        },
        {
          title: 'Server sends cumulative ACK = 3001 -> App reads contiguous stream',
          activeEdge: 'r-s',
          highlightDevices: ['server', 'client'],
          deviceStates: { client: 'All Acked', router: 'Idle', server: 'App Delivered 3KB' },
          explanation: 'Receiver delivers contiguous bytes 1..3000 upward to the application socket with cumulative ACK=3001.',
          terminology: 'Cumulative acknowledgement covers all in-order bytes.',
          packet: createPacketSpec({
            id: 'tx-5', protocol: 'TCP', type: 'ACK', label: 'Cumulative ACK = 3001',
            from: 'server', to: 'client', srcPort: '443', dstPort: '53100', seq: 1, ack: 3001,
            state: 'delivered',
            headers: { Flags: 'ACK=1', Ack: 3001, Window: 64240 },
            payload: 'Contiguous delivery confirmed up to byte 3000',
          }),
        },
      ],
    },
    smooth: {
      label: 'In-Order Sliding Window (Zero Loss)',
      outcome: 'success',
      completionBanner: 'IN-ORDER STREAM DELIVERED',
      steps: [
        {
          title: 'Sender pipelines Seg #1 + Seg #2 within 64KB window',
          activeEdge: 'c-r',
          highlightDevices: ['client', 'server'],
          deviceStates: { client: 'Window=64KB', router: 'Forwarding', server: 'Receiving' },
          explanation: 'Multiple segments fly back-to-back without waiting for individual ACKs up to min(rwnd, cwnd).',
          terminology: 'Pipelining boosts throughput across high-BDP paths.',
          packet: createPacketSpec({
            id: 'tx-s1', protocol: 'TCP', type: 'PSH-ACK', label: 'Seg #1+#2 (Seq=1..2000)',
            from: 'client', to: 'server', srcPort: '53100', dstPort: '443', seq: 1, ack: 1,
            headers: { Seq: 1, Len: 2000 },
            payload: 'Pipelined Stream Data',
          }),
        },
        {
          title: 'Receiver confirms cumulative ACK = 2001',
          activeEdge: 'r-s',
          highlightDevices: ['server', 'client'],
          deviceStates: { client: 'Window Slides', router: 'Idle', server: 'App Read Complete' },
          explanation: 'Server acknowledges 2000 bytes cleanly with one cumulative ACK.',
          terminology: 'Reliable ordered byte delivery.',
          packet: createPacketSpec({
            id: 'tx-s2', protocol: 'TCP', type: 'ACK', label: 'ACK = 2001',
            from: 'server', to: 'client', srcPort: '443', dstPort: '53100', seq: 1, ack: 2001,
            state: 'delivered',
            headers: { Ack: 2001, Window: 64240 },
            payload: 'Stream ACK',
          }),
        },
      ],
    },
  },
  challenge: {
    question: 'Why does TCP trigger Fast Retransmit after receiving 3 duplicate ACKs with Ack=1001?',
    options: [
      { id: 'gap', label: 'Out-of-order later segments arrived, indicating segment starting at 1001 was likely lost.' },
      { id: 'close', label: 'The receiver is shutting down the socket.' },
      { id: 'udp', label: 'TCP switched to stateless UDP transmission.' },
    ],
    correctId: 'gap',
    explanation: 'Duplicate ACKs show later segments reached the receiver while byte 1001 remained missing, allowing immediate recovery before an expensive RTO timeout.',
  },
};
