import { createPacketSpec } from '../engine/packetFactory.js';

const DEVICES = [
  { id: 'as100', name: 'AS 100 Border Router', role: 'Origin AS (203.0.113.0/24)', ip: '198.51.100.1', type: 'router', x: 140, y: 170 },
  { id: 'as200', name: 'AS 200 Transit ISP', role: 'eBGP Peer', ip: '198.51.100.2', type: 'router', x: 400, y: 170 },
  { id: 'as300', name: 'AS 300 Tier-1 Backbone', role: 'Route Consumer', ip: '192.0.2.3', type: 'router', x: 660, y: 170 },
];

const CONNECTIONS = [
  { id: '100-200', from: 'as100', to: 'as200', label: 'eBGP TCP/179' },
  { id: '200-300', from: 'as200', to: 'as300', label: 'eBGP TCP/179' },
];

export const bgpRoutingFlow = {
  id: 'bgp-routing',
  flowNumber: 11,
  name: 'BGP Routing',
  category: 'Core Routing & WAN',
  difficulty: 'Advanced',
  summary: 'Inter-domain path-vector exchange: OPEN, UPDATE prefix NLRI, AS_PATH loop detection, KEEPALIVE, and NOTIFICATION.',
  educationalNote: 'Simplified educational BGP path-selection model; production routers evaluate full BGP decision trees (Weight, Local_Pref, MED, RPKI).',
  supportsInteractive: { srcIp: true, dstIp: true },
  devices: DEVICES,
  connections: CONNECTIONS,
  defaultScenario: 'success',
  scenarios: {
    success: {
      label: 'eBGP Peering, Prefix Advertisement & Route Selection',
      outcome: 'success',
      completionBanner: 'PREFIX 203.0.113.0/24 INSTALLED VIA AS_PATH [200, 100]',
      steps: [
        {
          title: '1. AS 100 & AS 200 establish TCP 179 & exchange BGP OPEN',
          activeEdge: '100-200',
          highlightDevices: ['as100', 'as200'],
          deviceStates: { as100: 'Established', as200: 'Established', as300: 'Active' },
          explanation: 'Peers open TCP port 179 and exchange BGP OPEN messages advertising AS numbers, BGP Version 4, and Hold Timer.',
          terminology: 'eBGP runs between different Autonomous Systems.',
          packet: createPacketSpec({
            id: 'bgp-1', protocol: 'BGP-4', type: 'OPEN', label: 'BGP OPEN (MyAS=100, Hold=180s)',
            from: 'as100', to: 'as200', srcPort: '49100', dstPort: '179',
            headers: { MsgType: 'OPEN (1)', MyAS: 100, HoldTime: 180, Identifier: '198.51.100.1' },
            payload: 'Capabilities: Multiprotocol IPv4/IPv6',
          }),
        },
        {
          title: '2. AS 100 sends BGP UPDATE advertising 203.0.113.0/24',
          activeEdge: '100-200',
          highlightDevices: ['as100', 'as200'],
          deviceStates: { as100: 'Advertised /24', as200: 'Prepended AS200', as300: 'Idle' },
          explanation: 'AS 100 injects its prefix into BGP UPDATE with AS_PATH = [100] and NEXT_HOP = 198.51.100.1.',
          terminology: 'NLRI carries IP prefix reachability.',
          packet: createPacketSpec({
            id: 'bgp-2', protocol: 'BGP-4', type: 'UPDATE', label: 'UPDATE 203.0.113.0/24 [100]',
            from: 'as100', to: 'as200', srcPort: '49100', dstPort: '179',
            headers: { NLRI: '203.0.113.0/24', AS_PATH: '[100]', Origin: 'IGP' },
            payload: 'Prefix Advertisement',
          }),
        },
        {
          title: '3. AS 200 propagates UPDATE to AS 300 with AS_PATH [200, 100]',
          activeEdge: '200-300',
          highlightDevices: ['as200', 'as300'],
          deviceStates: { as100: 'Established', as200: 'Transit Forwarding', as300: 'Route Installed' },
          explanation: 'AS 200 prepends its own ASN (200) before advertising to AS 300. AS 300 checks no loop (300 not in [200,100]) and installs best path.',
          terminology: 'AS_PATH guarantees loop prevention across internet scale.',
          packet: createPacketSpec({
            id: 'bgp-3', protocol: 'BGP-4', type: 'UPDATE', label: 'UPDATE /24 AS_PATH=[200,100]',
            from: 'as200', to: 'as300', srcPort: '179', dstPort: '52110',
            headers: { NLRI: '203.0.113.0/24', AS_PATH: '[200, 100]' },
            payload: 'Best Path Selected in RIB',
          }),
        },
        {
          title: '4. Periodic BGP KEEPALIVE maintains adjacency',
          activeEdge: '200-300',
          highlightDevices: ['as200', 'as300'],
          deviceStates: { as100: 'Healthy', as200: 'Healthy', as300: 'FIB Synchronized' },
          explanation: 'Lightweight 19-byte KEEPALIVE headers confirm peer liveness before the Hold Timer expires.',
          terminology: 'Incremental updates mean BGP avoids flooding full routing tables.',
          packet: createPacketSpec({
            id: 'bgp-4', protocol: 'BGP-4', type: 'KEEPALIVE', label: 'BGP KEEPALIVE (19B)',
            from: 'as300', to: 'as200', srcPort: '52110', dstPort: '179',
            state: 'delivered',
            headers: { MsgType: 'KEEPALIVE (4)', Length: '19 bytes' },
            payload: 'Adjacency healthy',
          }),
        },
      ],
    },
    withdrawal: {
      label: 'Failure: Link Flaps -> Route Withdrawal & NOTIFICATION',
      outcome: 'failure',
      completionBanner: 'BGP ROUTE WITHDRAWN — SESSION NOTIFICATION RECEIVED',
      steps: [
        {
          title: 'AS 100 link drops -> AS 200 sends UPDATE Withdrawn Routes',
          activeEdge: '200-300',
          highlightDevices: ['as200', 'as300'],
          deviceStates: { as100: 'Interface Down', as200: 'Withdrawing /24', as300: 'Purging RIB' },
          explanation: 'AS 200 immediately signals AS 300 to remove 203.0.113.0/24 via Withdrawn Routes field.',
          terminology: 'Explicit route withdrawal accelerates global convergence.',
          packet: createPacketSpec({
            id: 'bgp-f1', protocol: 'BGP-4', type: 'WITHDRAW', label: 'UPDATE: Withdraw /24',
            from: 'as200', to: 'as300', state: 'error',
            headers: { WithdrawnPrefix: '203.0.113.0/24' },
            payload: 'Prefix removed from AS 300 forwarding table',
          }),
        },
        {
          title: 'Peer sends BGP NOTIFICATION (Hold Timer Expired)',
          activeEdge: '100-200',
          highlightDevices: ['as200', 'as100'],
          deviceStates: { as100: 'Session Torn Down', as200: 'Idle', as300: 'No Path' },
          explanation: 'BGP NOTIFICATION reports error code and tears down TCP session cleanly.',
          terminology: 'NOTIFICATION = BGP fatal session error.',
          packet: createPacketSpec({
            id: 'bgp-f2', protocol: 'BGP-4', type: 'NOTIFICATION', label: 'NOTIFICATION (Hold Timer)',
            from: 'as200', to: 'as100', state: 'error',
            headers: { ErrorCode: '4 (Hold Timer Expired)' },
            payload: 'BGP adjacency closed',
          }),
        },
      ],
    },
  },
  challenge: {
    question: 'How does BGP prevent routing loops when prefixes traverse dozens of ISPs worldwide?',
    options: [
      { id: 'aspath', label: 'Each AS prepends its Autonomous System Number to AS_PATH; a router drops any UPDATE already containing its own ASN.' },
      { id: 'ttl', label: 'BGP limits AS_PATH using IP TTL = 4.' },
      { id: 'arp', label: 'Routers broadcast ARP across submarine cables.' },
    ],
    correctId: 'aspath',
    explanation: 'Checking whether its own ASN already appears in the received AS_PATH vector guarantees loop-free inter-domain paths.',
  },
};
