import { createPacketSpec } from '../engine/packetFactory.js';

const DEVICES = [
  { id: 'dev_a', name: 'Branch Workstation A', role: 'Internal LAN Host', ip: '10.1.0.10', type: 'client', x: 85, y: 170 },
  { id: 'gw_a', name: 'IPsec Gateway A', role: 'Site A VPN Concentrator', ip: '198.51.100.1', type: 'vpn', x: 245, y: 170 },
  { id: 'gw_b', name: 'IPsec Gateway B', role: 'HQ VPN Concentrator', ip: '203.0.113.1', type: 'vpn', x: 555, y: 170 },
  { id: 'dev_b', name: 'HQ File Server B', role: 'Private Intranet Server', ip: '10.2.0.50', type: 'server', x: 715, y: 170 },
];

const CONNECTIONS = [
  { id: 'a-gwa', from: 'dev_a', to: 'gw_a', label: 'LAN Plaintext' },
  { id: 'vpn-tun', from: 'gw_a', to: 'gw_b', label: 'ESP Encrypted VPN Tunnel', encrypted: true },
  { id: 'gwb-b', from: 'gw_b', to: 'dev_b', label: 'HQ LAN Plaintext' },
];

export const ipsecTunnelFlow = {
  id: 'ipsec-tunnel',
  flowNumber: 12,
  name: 'IPsec VPN Tunnel',
  category: 'Security & Encryption',
  difficulty: 'Advanced',
  summary: 'Site-to-site IKEv2 Security Association negotiation + Tunnel Mode ESP encapsulated packet forwarding.',
  educationalNote: 'Simplified educational IPsec/IKEv2 model demonstrating tunnel mode encapsulation and ESP.',
  supportsInteractive: { srcIp: true, dstIp: true },
  devices: DEVICES,
  connections: CONNECTIONS,
  defaultScenario: 'success',
  scenarios: {
    success: {
      label: 'IKEv2 SA Establishment + ESP Tunnel Forwarding',
      outcome: 'success',
      completionBanner: 'SITE-TO-SITE IPSEC ESP TUNNEL DELIVERED SAFELY',
      steps: [
        {
          title: '1. Gateway A & B negotiate IKEv2 SA_INIT & IKE_AUTH (UDP 500/4500)',
          activeEdge: 'vpn-tun',
          highlightDevices: ['gw_a', 'gw_b'],
          deviceStates: { dev_a: 'Idle', gw_a: 'IKE SA Active', gw_b: 'IKE SA Active', dev_b: 'Ready' },
          explanation: 'Gateways authenticate each other via PSK/Certificates and establish bi-directional Child Security Associations (SPI keys).',
          terminology: 'IKEv2 creates symmetric keys and Security Parameter Index (SPI).',
          packet: createPacketSpec({
            id: 'ipsec-1', protocol: 'IKEv2', type: 'IKE_AUTH', label: 'IKEv2 SA Established (SPI)',
            from: 'gw_a', to: 'gw_b', srcPort: '500', dstPort: '500', encrypted: true, state: 'encrypted',
            headers: { Proposal: 'AES-256-GCM + SHA256 + DH14', ChildSPI: '0x9A8B7C6D' },
            payload: 'Security Association keys installed',
          }),
        },
        {
          title: '2. Device A sends private packet 10.1.0.10 -> 10.2.0.50 to Gateway A',
          activeEdge: 'a-gwa',
          highlightDevices: ['dev_a', 'gw_a'],
          deviceStates: { dev_a: 'Tx LAN Packet', gw_a: 'Encapsulating ESP', gw_b: 'Listening', dev_b: 'Ready' },
          explanation: 'Workstation sends normal internal IP packet; Gateway A matches crypto ACL for 10.2.0.0/16.',
          terminology: 'Inner IP packet remains invisible on public WAN.',
          packet: createPacketSpec({
            id: 'ipsec-2', protocol: 'IPv4/SMB', type: 'INNER_PKT', label: 'Inner Packet (10.1.0.10->10.2.0.50)',
            from: 'dev_a', to: 'gw_a',
            headers: { InnerSrc: '10.1.0.10', InnerDst: '10.2.0.50' },
            payload: 'Internal corporate SMB payload',
          }),
        },
        {
          title: '3. Gateway A wraps full packet inside ESP Tunnel -> Gateway B',
          activeEdge: 'vpn-tun',
          highlightDevices: ['gw_a', 'gw_b'],
          deviceStates: { dev_a: 'Idle', gw_a: 'ESP Encrypted', gw_b: 'Decrypting ESP', dev_b: 'Ready' },
          explanation: 'Gateway A encrypts entire inner IP packet, adds ESP Header + ICV Auth Tag, and prepends new Outer IP (198.51.100.1 -> 203.0.113.1).',
          terminology: 'IP Protocol 50 = ESP Tunnel Mode hides private internal IPs.',
          packet: createPacketSpec({
            id: 'ipsec-3', protocol: 'IPsec ESP', type: 'ESP_TUNNEL', label: 'ESP Encrypted Packet (Proto 50)',
            from: 'gw_a', to: 'gw_b', encrypted: true, state: 'encrypted',
            headers: { OuterIP: '198.51.100.1->203.0.113.1', SPI: '0x9A8B7C6D', Mode: 'Tunnel (AES-GCM)' },
            payload: '[Encrypted Inner IP Header + SMB Payload + ESP Auth Tag]',
          }),
        },
        {
          title: '4. Gateway B decrypts ESP & forwards original packet to Device B',
          activeEdge: 'gwb-b',
          highlightDevices: ['gw_b', 'dev_b'],
          deviceStates: { dev_a: 'Delivered', gw_a: 'Tunnel Up', gw_b: 'Decapsulated', dev_b: 'Received!' },
          explanation: 'Gateway B verifies ESP Auth Tag & anti-replay counter, decrypts outer wrapper, and routes original 10.1.0.10->10.2.0.50 packet.',
          terminology: 'End-to-end site transparency across untrusted Internet.',
          packet: createPacketSpec({
            id: 'ipsec-4', protocol: 'IPv4/SMB', type: 'DECAPSULATED', label: 'Inner Packet -> 10.2.0.50',
            from: 'gw_b', to: 'dev_b', state: 'delivered',
            headers: { RestoredSrc: '10.1.0.10', RestoredDst: '10.2.0.50' },
            payload: 'Original private intranet frame delivered',
          }),
        },
      ],
    },
    sa_mismatch: {
      label: 'Failure: IKEv2 Cipher Proposal Mismatch (NO_PROPOSAL_CHOSEN)',
      outcome: 'failure',
      completionBanner: 'VPN TUNNEL FAILED — IKEV2 NO_PROPOSAL_CHOSEN',
      steps: [
        {
          title: 'Gateway B rejects mismatched encryption cipher during IKE_SA_INIT',
          activeEdge: 'vpn-tun',
          highlightDevices: ['gw_b', 'gw_a'],
          deviceStates: { dev_a: 'Timeout', gw_a: 'Tunnel Down', gw_b: 'Policy Reject', dev_b: 'Unreachable' },
          explanation: 'Phase 1 crypto policies disagree between peers so no IPsec Security Association can be built.',
          terminology: 'NO_PROPOSAL_CHOSEN.',
          packet: createPacketSpec({
            id: 'ipsec-f1', protocol: 'IKEv2', type: 'NOTIFY_ERROR', label: 'NO_PROPOSAL_CHOSEN',
            from: 'gw_b', to: 'gw_a', srcPort: '500', dstPort: '500', state: 'error',
            headers: { NotifyType: 'NO_PROPOSAL_CHOSEN (14)' },
            payload: 'Encryption/DH transforms do not match between peers',
          }),
        },
      ],
    },
  },
  challenge: {
    question: 'In IPsec Tunnel Mode with ESP, why do public Internet routers only see the Gateway A -> Gateway B outer IP header?',
    options: [
      { id: 'encap', label: 'Tunnel Mode encapsulates and encrypts the entire original inner IP packet inside a new outer IP + ESP wrapper.' },
      { id: 'nat', label: 'BGP rewrites private IPs into MAC addresses.' },
      { id: 'http', label: 'ESP compresses HTML headers at Layer 7.' },
    ],
    correctId: 'encap',
    explanation: 'Tunnel mode protects both payload and original source/destination IP headers by encapsulating the whole inner packet inside ESP.',
  },
};
