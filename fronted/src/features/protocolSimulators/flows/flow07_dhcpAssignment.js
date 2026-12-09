import { createPacketSpec } from '../engine/packetFactory.js';

const DEVICES = [
  { id: 'client', name: 'New Host (NIC)', role: 'DHCP Client (UDP 68)', ip: '0.0.0.0', type: 'wireless', x: 140, y: 170 },
  { id: 'switch', name: 'LAN Access Switch', role: 'L2 Broadcast Domain', ip: 'VLAN 10', type: 'switch', x: 400, y: 170 },
  { id: 'dhcp', name: 'DHCP Server', role: 'Address Pool 192.168.1.50-200', ip: '192.168.1.2', type: 'server', x: 660, y: 170 },
];

const CONNECTIONS = [
  { id: 'c-sw', from: 'client', to: 'switch', label: '802.3 Ethernet Broadcast' },
  { id: 'sw-d', from: 'switch', to: 'dhcp', label: 'UDP 67/68' },
];

export const dhcpAssignmentFlow = {
  id: 'dhcp-assignment',
  flowNumber: 7,
  name: 'DHCP IP Address Assignment',
  category: 'Core Infrastructure',
  difficulty: 'Beginner',
  summary: '4-step DORA broadcast lease flow: Discover -> Offer -> Request -> Acknowledge.',
  supportsInteractive: { dstIp: true },
  devices: DEVICES,
  connections: CONNECTIONS,
  defaultScenario: 'success',
  scenarios: {
    success: {
      label: 'DORA Lease Success (192.168.1.50 /24)',
      outcome: 'success',
      completionBanner: 'LEASE ACTIVE: 192.168.1.50/24 | GW: 192.168.1.1 | DNS: 1.1.1.1',
      steps: [
        {
          title: 'D — Client broadcasts DHCPDISCOVER (0.0.0.0 -> 255.255.255.255)',
          activeEdge: 'c-sw',
          highlightDevices: ['client', 'switch', 'dhcp'],
          deviceStates: { client: 'INIT -> SELECTING', switch: 'Flooding Broadcast', dhcp: 'Allocating IP' },
          explanation: 'Host has no IP yet so it broadcasts UDP port 68->67 seeking any DHCP server on the LAN.',
          terminology: 'Limited broadcast MAC FF:FF:FF:FF:FF:FF.',
          packet: createPacketSpec({
            id: 'dhcp-1', protocol: 'DHCP', type: 'DISCOVER', label: 'DHCPDISCOVER (Broadcast)',
            from: 'client', to: 'dhcp', srcPort: '68', dstPort: '67', dstIpOverride: '255.255.255.255',
            headers: { MsgType: 'DISCOVER (1)', XID: '0x3903F326', ClientMAC: '00:1A:2B:3C:4D:5E' },
            payload: 'Requesting IPv4 config',
          }),
        },
        {
          title: 'O — DHCP Server replies DHCPOFFER (192.168.1.50)',
          activeEdge: 'sw-d',
          highlightDevices: ['dhcp', 'client'],
          deviceStates: { client: 'Evaluating Offer', switch: 'Forwarding', dhcp: 'Reserved .50' },
          explanation: 'Server offers 192.168.1.50 with subnet mask 255.255.255.0, gateway 192.168.1.1, DNS 1.1.1.1, and 24h lease.',
          terminology: 'YIADDR holds proposed client IP.',
          packet: createPacketSpec({
            id: 'dhcp-2', protocol: 'DHCP', type: 'OFFER', label: 'DHCPOFFER (192.168.1.50)',
            from: 'dhcp', to: 'client', srcPort: '67', dstPort: '68',
            headers: { OfferedIP: '192.168.1.50', Mask: '255.255.255.0', Gateway: '192.168.1.1', DNS: '1.1.1.1', Lease: '86400s' },
            payload: 'Offered IPv4 Lease Parameters',
          }),
        },
        {
          title: 'R — Client broadcasts DHCPREQUEST accepting 192.168.1.50',
          activeEdge: 'c-sw',
          highlightDevices: ['client', 'dhcp'],
          deviceStates: { client: 'REQUESTING', switch: 'Broadcast', dhcp: 'Finalizing Lease' },
          explanation: 'Client formally requests the offered IP so any competing DHCP servers know their offers were declined.',
          terminology: 'Option 50 = Requested IP; Option 54 = Server Identifier.',
          packet: createPacketSpec({
            id: 'dhcp-3', protocol: 'DHCP', type: 'REQUEST', label: 'DHCPREQUEST (192.168.1.50)',
            from: 'client', to: 'dhcp', srcPort: '68', dstPort: '67', dstIpOverride: '255.255.255.255',
            headers: { Option50: '192.168.1.50', Option54: '192.168.1.2' },
            payload: 'Accepting server offer',
          }),
        },
        {
          title: 'A — Server commits DHCPACK (86400s Lease)',
          activeEdge: 'sw-d',
          highlightDevices: ['dhcp', 'client'],
          deviceStates: { client: 'BOUND (192.168.1.50)', switch: 'Forwarding', dhcp: 'Lease Active' },
          explanation: 'Server commits binding to its lease table; client performs DAD/ARP check and configures its network interface.',
          terminology: 'Renewal timers T1=50%, T2=87.5%.',
          packet: createPacketSpec({
            id: 'dhcp-4', protocol: 'DHCP', type: 'ACK', label: 'DHCPACK (Lease Bound)',
            from: 'dhcp', to: 'client', srcPort: '67', dstPort: '68',
            state: 'delivered',
            headers: { YIADDR: '192.168.1.50', Subnet: '/24', Gateway: '192.168.1.1', DNS: '1.1.1.1', LeaseTime: '24 hours' },
            payload: 'NIC configured with 192.168.1.50/24',
          }),
        },
      ],
    },
    pool_exhausted: {
      label: 'Failure: Address Pool Exhausted / Timeout -> APIPA',
      outcome: 'failure',
      completionBanner: 'DHCP FAILED — HOST FALLBACK TO APIPA (169.254.x.x)',
      steps: [
        {
          title: 'Client broadcasts DHCPDISCOVER',
          activeEdge: 'c-sw',
          highlightDevices: ['client', 'dhcp'],
          deviceStates: { client: 'Discover Sent', switch: 'Forwarding', dhcp: 'Pool Empty (0 free)' },
          explanation: 'Host seeks an address on a subnet whose DHCP pool has zero remaining unallocated leases.',
          terminology: 'Exhausted subnet scope.',
          packet: createPacketSpec({
            id: 'dhcp-f1', protocol: 'DHCP', type: 'DISCOVER', label: 'DHCPDISCOVER',
            from: 'client', to: 'dhcp', srcPort: '68', dstPort: '67', dstIpOverride: '255.255.255.255',
            headers: { MsgType: 'DISCOVER' },
            payload: 'No free leases available',
          }),
        },
        {
          title: 'No Offer / Timeout -> Host assigns link-local 169.254.x.x',
          activeEdge: 'sw-d',
          highlightDevices: ['client'],
          deviceStates: { client: 'APIPA 169.254.42.10', switch: 'Local Link Only', dhcp: 'Scope Full' },
          explanation: 'After DHCP retries time out with no DHCPOFFER, OS self-assigns non-routable 169.254.0.0/16 APIPA address.',
          terminology: 'APIPA allows local LAN communication only — no gateway/internet.',
          packet: createPacketSpec({
            id: 'dhcp-f2', protocol: 'DHCP', type: 'TIMEOUT', label: 'No Offer -> APIPA Fallback',
            from: 'dhcp', to: 'client', state: 'error',
            headers: { FallbackIP: '169.254.42.10/16', Gateway: 'None' },
            payload: 'DHCP lease assignment failed',
          }),
        },
      ],
    },
  },
  challenge: {
    question: 'A workstation shows IP address 169.254.18.77 with subnet mask 255.255.0.0 and no Default Gateway. What failed?',
    options: [
      { id: 'apipa', label: 'The host could not receive a DHCP lease from any DHCP server and fell back to APIPA link-local addressing.' },
      { id: 'bgp', label: 'BGP AS path selection failed at the ISP.' },
      { id: 'tls', label: 'The browser failed TLS certificate pinning.' },
    ],
    correctId: 'apipa',
    explanation: '169.254.0.0/16 (RFC 3927) is automatically configured when DHCP Discover receives no response.',
  },
};
