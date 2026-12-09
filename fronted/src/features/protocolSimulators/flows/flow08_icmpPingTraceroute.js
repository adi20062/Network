import { createPacketSpec } from '../engine/packetFactory.js';

const DEVICES = [
  { id: 'src', name: 'Source Host', role: 'Ping / Traceroute Origin', ip: '10.0.0.5', type: 'client', x: 95, y: 170 },
  { id: 'r1', name: 'Router 1 (Gateway)', role: 'Hop 1 Gateway', ip: '10.0.0.1', type: 'router', x: 295, y: 170 },
  { id: 'r2', name: 'Router 2 (Core)', role: 'Hop 2 ISP Core', ip: '172.16.0.1', type: 'router', x: 500, y: 170 },
  { id: 'dst', name: 'Destination Server', role: 'Target Host', ip: '203.0.113.20', type: 'server', x: 700, y: 170 },
];

const CONNECTIONS = [
  { id: 's-r1', from: 'src', to: 'r1', label: 'Hop 1 (RTT ~2ms)' },
  { id: 'r1-r2', from: 'r1', to: 'r2', label: 'Hop 2 (RTT ~9ms)' },
  { id: 'r2-d', from: 'r2', to: 'dst', label: 'Hop 3 (RTT ~18ms)' },
];

export const icmpPingTracerouteFlow = {
  id: 'icmp-ping-traceroute',
  flowNumber: 8,
  name: 'ICMP Ping and Traceroute',
  category: 'Network & Diagnostics',
  difficulty: 'Beginner',
  summary: 'Multi-hop Echo Request/Reply, TTL expiry (Time Exceeded Type 11), RTT timing, and Destination Unreachable.',
  supportsInteractive: { srcIp: true, dstIp: true },
  devices: DEVICES,
  connections: CONNECTIONS,
  defaultScenario: 'traceroute_ping',
  scenarios: {
    traceroute_ping: {
      label: 'Multi-Hop Traceroute (TTL=1,2) + Echo Reply',
      outcome: 'success',
      completionBanner: 'DESTINATION REACHED — 3 HOPS, RTT 18ms',
      steps: [
        {
          title: 'Traceroute Probe #1 (TTL=1) expires at Router 1',
          activeEdge: 's-r1',
          highlightDevices: ['src', 'r1'],
          deviceStates: { src: 'TTL=1 Sent', r1: 'TTL->0 Expired!', r2: 'Idle', dst: 'Idle' },
          explanation: 'Router 1 decrements TTL from 1 to 0, drops probe, and returns ICMP Type 11 (Time Exceeded) revealing Hop 1 IP.',
          terminology: 'Traceroute probes increment TTL=1, 2, 3... to map intermediate routers.',
          packet: createPacketSpec({
            id: 'icmp-1', protocol: 'ICMP', type: 'TIME_EXCEEDED', label: 'TTL=1 -> Type 11 @ R1 (2ms)',
            from: 'r1', to: 'src', headers: { Type: '11 (Time Exceeded)', Code: 0, HopIP: '10.0.0.1', RTT: '2.1 ms' },
            payload: 'Hop 1 discovered: 10.0.0.1',
          }),
        },
        {
          title: 'Traceroute Probe #2 (TTL=2) reaches Router 2 -> Time Exceeded',
          activeEdge: 'r1-r2',
          highlightDevices: ['r1', 'r2', 'src'],
          deviceStates: { src: 'Hop 2 = 172.16.0.1', r1: 'Forwarded', r2: 'TTL->0 Expired!', dst: 'Idle' },
          explanation: 'Probe passes R1 (TTL=1) and expires at R2 (TTL=0), returning ICMP Time Exceeded from 172.16.0.1.',
          terminology: 'Each router must decrement IP TTL/Hop Limit by 1.',
          packet: createPacketSpec({
            id: 'icmp-2', protocol: 'ICMP', type: 'TIME_EXCEEDED', label: 'TTL=2 -> Type 11 @ R2 (9ms)',
            from: 'r2', to: 'src', headers: { Type: '11 (Time Exceeded)', HopIP: '172.16.0.1', RTT: '9.4 ms' },
            payload: 'Hop 2 discovered: 172.16.0.1',
          }),
        },
        {
          title: 'ICMP Echo Request (Type 8, TTL=64) reaches Destination',
          activeEdge: 'r2-d',
          highlightDevices: ['src', 'r1', 'r2', 'dst'],
          deviceStates: { src: 'Ping Sent', r1: 'TTL=63', r2: 'TTL=62', dst: 'Echo Rx!' },
          explanation: 'Full Ping Echo Request traverses R1 -> R2 -> Destination cleanly with sufficient TTL.',
          terminology: 'ICMP Type 8 Code 0 = Echo Request.',
          packet: createPacketSpec({
            id: 'icmp-3', protocol: 'ICMP', type: 'ECHO_REQ', label: 'Echo Request (Type 8, Seq=1)',
            from: 'src', to: 'dst', headers: { Type: '8 (Echo Request)', IPProto: 1, TTL: 64, Seq: 1 },
            payload: '32-byte timestamp echo payload',
          }),
        },
        {
          title: 'Destination replies ICMP Echo Reply (Type 0, RTT 18.2ms)',
          activeEdge: 'r2-d',
          highlightDevices: ['dst', 'src'],
          deviceStates: { src: 'Reply Rx (18.2ms)', r1: 'Idle', r2: 'Idle', dst: 'Replied' },
          explanation: 'Destination returns matching Identifier & Sequence in Type 0 Echo Reply confirming two-way L3 reachability.',
          terminology: 'ICMP Type 0 Code 0 = Echo Reply.',
          packet: createPacketSpec({
            id: 'icmp-4', protocol: 'ICMP', type: 'ECHO_REPLY', label: 'Echo Reply (Type 0, 18ms)',
            from: 'dst', to: 'src', state: 'delivered',
            headers: { Type: '0 (Echo Reply)', Seq: 1, RTT: '18.2 ms' },
            payload: '64 bytes from 203.0.113.20: icmp_seq=1 ttl=62 time=18.2 ms',
          }),
        },
      ],
    },
    unreachable: {
      label: 'Failure: Destination Unreachable (Type 3)',
      outcome: 'failure',
      completionBanner: 'ICMP TYPE 3 — DESTINATION NETWORK UNREACHABLE',
      steps: [
        {
          title: 'Source pings offline subnet -> Router 2 finds no route',
          activeEdge: 'r1-r2',
          highlightDevices: ['src', 'r2'],
          deviceStates: { src: 'Awaiting Reply', r1: 'Forwarded', r2: 'No Route!', dst: 'Unreachable' },
          explanation: 'Router 2 has no routing table entry or ARP adjacency for the target destination.',
          terminology: 'Drop & notify origin.',
          packet: createPacketSpec({
            id: 'icmp-f1', protocol: 'ICMP', type: 'ECHO_REQ', label: 'Echo Request -> No Route',
            from: 'src', to: 'r2', headers: { Type: 8, TTL: 64 },
            payload: 'ICMP Ping attempt',
          }),
        },
        {
          title: 'Router 2 sends ICMP Type 3 Code 0 (Network Unreachable)',
          activeEdge: 'r1-r2',
          highlightDevices: ['r2', 'src'],
          deviceStates: { src: 'Error: Unreachable', r2: 'Sent Type 3' },
          explanation: 'Router notifies Source host with ICMP Type 3 Destination Unreachable instead of letting Source hang.',
          terminology: 'Code 0 = Net Unreachable; Code 1 = Host Unreachable.',
          packet: createPacketSpec({
            id: 'icmp-f2', protocol: 'ICMP', type: 'UNREACHABLE', label: 'Type 3 Net Unreachable',
            from: 'r2', to: 'src', state: 'error',
            headers: { Type: '3 (Destination Unreachable)', Code: 0 },
            payload: 'From 172.16.0.1: Destination Net Unreachable',
          }),
        },
      ],
    },
  },
  challenge: {
    question: 'Why does traceroute intentionally send initial packets with IP TTL = 1, 2, 3 instead of TTL = 64?',
    options: [
      { id: 'ttl', label: 'To force each intermediate router to expire TTL and send back ICMP Time Exceeded (Type 11), revealing hop IPs.' },
      { id: 'speed', label: 'Lower TTL skips DNS resolution.' },
      { id: 'mtu', label: 'TTL=1 compresses Ethernet headers.' },
    ],
    correctId: 'ttl',
    explanation: 'Setting TTL=n forces the n-th router hop to decrement TTL to 0 and reply with its source IP via ICMP Type 11.',
  },
};
